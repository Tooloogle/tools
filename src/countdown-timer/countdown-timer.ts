import { html, nothing, TemplateResult } from 'lit';
import { WebComponentBase } from '../_web-component/WebComponentBase.js';
import countdownTimerStyles from './countdown-timer.css.js';
import { customElement, property, state } from 'lit/decorators.js';
import { live } from 'lit/directives/live.js';
import { isBrowser } from '../_utils/DomUtils.js';
import { FinishAlerts } from './finish-alerts.js';
import {
    createTimer,
    durationFrom,
    extendTimer,
    formatTime,
    pauseTimer,
    settleTimer,
    startTimer,
    TimeFields,
    timeLeft,
    Timer,
    TimerStatus,
    toTimeFields,
} from './timer-state.js';

const DEFAULT_DURATION_MS = 5 * 60_000;
const PRESET_MINUTES = [1, 5, 10, 15];
const FIELDS: { name: keyof TimeFields; label: string; max: number }[] = [
    { name: 'hours', label: 'Hours', max: 99 },
    { name: 'minutes', label: 'Minutes', max: 59 },
    { name: 'seconds', label: 'Seconds', max: 59 },
];
const PRIMARY_LABELS: Record<TimerStatus, string> = {
    idle: 'Start',
    running: 'Pause',
    paused: 'Resume',
    finished: 'Start',
};

@customElement('countdown-timer')
export class CountdownTimer extends WebComponentBase {
    static override styles = [WebComponentBase.styles, countdownTimerStyles];

    @property({ type: Number }) targetTime = 0;
    @property({ type: String }) display = formatTime(DEFAULT_DURATION_MS);
    @property({ type: Boolean }) isRunning = false;
    @state() private timer = createTimer(DEFAULT_DURATION_MS);
    @state() private fields = toTimeFields(DEFAULT_DURATION_MS);
    private readonly alerts = new FinishAlerts(this);
    private intervalId: number | undefined;
    private finishId: number | undefined;
    private scheduledEnd = 0;
    private queryRead = false;

    override connectedCallback() {
        super.connectedCallback();
        if (!isBrowser()) {
            return;
        }

        if (!this.queryRead) {
            this.queryRead = true;
            this.startFromQuery();
        }

        if (this.isRunning) {
            this.tick();
        }
    }

    override disconnectedCallback() {
        super.disconnectedCallback();
        this.syncTicking();
    }

    private startFromQuery() {
        const params = new URLSearchParams(window.location.search);
        const duration = durationFrom(
            params.get('hours') || params.get('h'),
            params.get('minutes') || params.get('m'),
            params.get('seconds') || params.get('s'),
        );
        if (duration > 0) {
            this.load(duration);
            this.apply(startTimer(this.timer, Date.now()));
            this.alerts.autoStart();
        }
    }

    private apply(timer: Timer) {
        this.timer = timer;
        this.isRunning = timer.status === 'running';
        this.targetTime = timer.endsAt;
        this.display = formatTime(timeLeft(timer, Date.now()));
        this.alerts.update(timer, this.display);
        this.syncTicking();
    }

    private load(duration: number) {
        this.fields = toTimeFields(duration);
        this.apply(createTimer(duration));
    }

    private syncTicking() {
        const endsAt = this.isRunning && this.isConnected ? this.targetTime : 0;
        if (endsAt === this.scheduledEnd) {
            return;
        }

        this.scheduledEnd = endsAt;
        window.clearInterval(this.intervalId);
        window.clearTimeout(this.finishId);
        if (endsAt) {
            this.intervalId = window.setInterval(this.tick, 100);
            // Background tabs can throttle the interval to once a minute; a one-off timeout still ends on time.
            this.finishId = window.setTimeout(this.tick, endsAt - Date.now() + 10);
        }
    }

    private readonly tick = () => {
        this.apply(settleTimer(this.timer, Date.now()));
    };

    private onSubmit(event: Event) {
        event.preventDefault();
        this.alerts.unlock();
        const action = this.isRunning ? pauseTimer : startTimer;
        this.apply(action(this.timer, Date.now()));
    }

    private onFieldInput(event: Event) {
        const { name, value } = event.target as HTMLInputElement;
        this.fields = { ...this.fields, [name]: value };
        const { hours, minutes, seconds } = this.fields;
        this.apply(createTimer(durationFrom(hours, minutes, seconds)));
    }

    private onPreset(event: Event) {
        const { minutes } = (event.currentTarget as HTMLElement).dataset;
        this.alerts.unlock();
        this.load(durationFrom('0', minutes, '0'));
        this.apply(startTimer(this.timer, Date.now()));
    }

    private onReset() {
        this.load(this.timer.duration);
    }

    private onSoundChange(event: Event) {
        this.alerts.setSound((event.target as HTMLInputElement).checked);
    }

    private onNotifyChange(event: Event) {
        this.alerts.setNotify((event.target as HTMLInputElement).checked).catch(() => undefined);
    }

    private onEnableSound() {
        this.alerts.unlock();
    }

    private onAddMinute() {
        this.alerts.unlock();
        const timer = extendTimer(this.timer, 60_000, Date.now());
        if (timer.status === 'idle') {
            this.load(timer.duration);
        } else {
            this.apply(timer);
        }
    }

    private renderFields(): TemplateResult[] {
        const locked = this.timer.status === 'running' || this.timer.status === 'paused';
        return FIELDS.map(({ name, label, max }) => html`
            <label class="flex flex-col items-center gap-1 text-sm text-gray-600 dark:text-gray-400">
                ${label}
                <input class="form-input w-20 text-center text-gray-900 dark:text-gray-100 disabled:opacity-60"
                    type="number" inputmode="numeric" min="0" max=${max} name=${name}
                    .value=${this.fields[name]} ?disabled=${locked} @input=${this.onFieldInput} />
            </label>`);
    }

    private renderForm(): TemplateResult {
        const { status, duration } = this.timer;
        return html`
            <form class="space-y-4" novalidate @submit=${this.onSubmit}>
                <div class="flex justify-center gap-2">${this.renderFields()}</div>
                <div class="flex gap-2 flex-wrap justify-center">
                    <button type="submit" class="btn btn-blue" ?disabled=${status === 'idle' && duration === 0}>
                        ${PRIMARY_LABELS[status]}
                    </button>
                    <button type="button" data-action="reset"
                        class="btn bg-gray-600 hover:bg-gray-700 dark:bg-gray-600 dark:hover:bg-gray-500"
                        ?disabled=${status === 'idle'} @click=${this.onReset}>Reset</button>
                    <button type="button" data-action="add-minute" class="btn btn-green"
                        @click=${this.onAddMinute}>+1 min</button>
                </div>
            </form>`;
    }

    private renderPresets(): TemplateResult {
        const buttons = PRESET_MINUTES.map(minutes => html`
            <button type="button" class="btn btn-blue btn-sm" data-minutes=${minutes}
                @click=${this.onPreset}>${minutes} min</button>`);
        return html`<div class="flex gap-2 flex-wrap justify-center" role="group" aria-label="Quick start">
            ${buttons}
        </div>`;
    }

    private renderAlertOptions(): TemplateResult {
        const { soundOn, notifyOn, notifyDenied, notifySupported } = this.alerts;
        const notify = html`<label class="flex items-center gap-2 cursor-pointer">
            <input type="checkbox" name="notify" .checked=${live(notifyOn)} @change=${this.onNotifyChange} />
            Notify me
        </label>`;
        const denied = html`<p class="text-center text-sm text-red-600 dark:text-red-400" role="alert">
            Notifications are not allowed for this site.
        </p>`;
        return html`
            <div class="flex flex-wrap justify-center gap-4 text-sm text-gray-600 dark:text-gray-400">
                <label class="flex items-center gap-2 cursor-pointer">
                    <input type="checkbox" name="sound" .checked=${live(soundOn)} @change=${this.onSoundChange} />
                    Alarm sound
                </label>
                ${notifySupported ? notify : nothing}
            </div>
            ${notifyDenied ? denied : nothing}`;
    }

    private renderDisplay(): TemplateResult {
        const finished = this.timer.status === 'finished';
        const color = finished
            ? 'timer-finished text-red-600 dark:text-red-400'
            : 'text-blue-600 dark:text-blue-400';
        const enableSound = html`<button type="button" data-action="enable-sound" class="btn btn-blue btn-sm"
            @click=${this.onEnableSound}>Enable alarm sound</button>`;
        return html`<div class="text-center">
            <div class="text-5xl sm:text-6xl font-mono font-bold ${color}" role="timer"
                aria-live="off">${this.display}</div>
            <p class="mt-2 min-h-7 text-lg font-semibold text-red-600 dark:text-red-400"
                role="status">${finished ? "Time's up!" : ''}</p>
            ${this.alerts.soundBlocked ? enableSound : nothing}
        </div>`;
    }

    override render() {
        return html`
            <div class="space-y-4">
                ${this.renderDisplay()}
                ${this.renderForm()}
                ${this.renderPresets()}
                ${this.renderAlertOptions()}
                <p class="text-center text-sm text-gray-600 dark:text-gray-400">
                    Start from a link with <code class="whitespace-nowrap">?minutes=5</code>
                    or <code class="whitespace-nowrap">?h=1&m=30&s=15</code>
                </p>
            </div>
        `;
    }
}

declare global {
    interface HTMLElementTagNameMap {
        'countdown-timer': CountdownTimer;
    }
}