import { html, TemplateResult } from 'lit';
import { WebComponentBase } from '../_web-component/WebComponentBase.js';
import countdownTimerStyles from './countdown-timer.css.js';
import { customElement, property, state } from 'lit/decorators.js';
import { isBrowser } from '../_utils/DomUtils.js';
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
    private intervalId: number | null = null;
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
        this.syncInterval();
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
        }
    }

    private apply(timer: Timer) {
        this.timer = timer;
        this.isRunning = timer.status === 'running';
        this.targetTime = timer.endsAt;
        this.display = formatTime(timeLeft(timer, Date.now()));
        this.syncInterval();
    }

    private load(duration: number) {
        this.fields = toTimeFields(duration);
        this.apply(createTimer(duration));
    }

    private syncInterval() {
        const needed = this.isRunning && this.isConnected;
        if (needed && this.intervalId === null) {
            this.intervalId = window.setInterval(this.tick, 100);
        } else if (!needed && this.intervalId !== null) {
            window.clearInterval(this.intervalId);
            this.intervalId = null;
        }
    }

    private readonly tick = () => {
        this.apply(settleTimer(this.timer, Date.now()));
    };

    private onSubmit(event: Event) {
        event.preventDefault();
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
        this.load(durationFrom('0', minutes, '0'));
        this.apply(startTimer(this.timer, Date.now()));
    }

    private onReset() {
        this.load(this.timer.duration);
    }

    private onAddMinute() {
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

    override render() {
        return html`
            <div class="space-y-4">
                <div class="text-center">
                    <div class="text-5xl sm:text-6xl font-mono font-bold text-blue-600 dark:text-blue-400" role="timer"
                        aria-live="off">${this.display}</div>
                    <p class="mt-2 min-h-7 text-lg font-semibold text-green-700 dark:text-green-400"
                        role="status">${this.timer.status === 'finished' ? "Time's up!" : ''}</p>
                </div>
                ${this.renderForm()}
                ${this.renderPresets()}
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