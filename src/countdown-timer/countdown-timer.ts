import { html, nothing, TemplateResult } from 'lit';
import { WebComponentBase } from '../_web-component/WebComponentBase.js';
import countdownTimerStyles from './countdown-timer.css.js';
import countdownArtStyles from '../_countdown-art/countdown-art.css.js';
import countdownControlsStyles from '../_countdown-art/countdown-controls.css.js';
import { containFocus, fullscreenButton, variantSwitcher } from '../_countdown-art/countdown-controls.js';
import { customElement, property, state } from 'lit/decorators.js';
import { isBrowser } from '../_utils/DomUtils.js';
import { PersistedChoice } from '../_utils/persisted-choice.js';
import { FullscreenController } from '../_controllers/fullscreen-controller.js';
import { FinishAlerts } from './finish-alerts.js';
import { actionButtons, alertOptions, durationInputs, presetButtons } from './countdown-timer-controls.js';
import {
    TIMER_VARIANTS,
    TIMER_VARIANT_LABELS,
    TIMER_VARIANT_RENDERERS,
    TimerVariant,
    TimerView,
} from './countdown-timer-variants.js';
import {
    createTimer,
    durationFrom,
    extendTimer,
    formatTime,
    pauseTimer,
    settleTimer,
    startTimer,
    timeLeft,
    Timer,
    timeUnits,
    toTimeFields,
} from './timer-state.js';

export const TIMER_VARIANT_STORAGE_KEY = 't-countdown-timer-variant';

const DEFAULT_DURATION_MS = 5 * 60_000;

@customElement('countdown-timer')
export class CountdownTimer extends WebComponentBase {
    static override styles = [
        WebComponentBase.styles, countdownArtStyles, countdownControlsStyles, countdownTimerStyles,
    ];

    @property({ type: Number }) targetTime = 0;
    @property({ type: String }) display = formatTime(DEFAULT_DURATION_MS);
    @property({ type: Boolean }) isRunning = false;
    @state() variant: TimerVariant = 'digital';
    @state() private timer = createTimer(DEFAULT_DURATION_MS);
    @state() private fields = toTimeFields(DEFAULT_DURATION_MS);
    /** Time left, rounded up to the second shown. */
    @state() private left = DEFAULT_DURATION_MS;
    private readonly choice = new PersistedChoice<TimerVariant>(TIMER_VARIANT_STORAGE_KEY, TIMER_VARIANTS, 'digital');
    private readonly alerts = new FinishAlerts(this);
    private readonly fullscreen = new FullscreenController(this, {
        target: () => this.renderRoot.querySelector<HTMLElement>('.ca-display'),
        wakeLock: true,
    });
    private intervalId: number | undefined;
    private finishId: number | undefined;
    private scheduledEnd = 0;
    private queryRead = false;

    override connectedCallback() {
        super.connectedCallback();
        if (!isBrowser()) {
            return;
        }

        this.variant = this.choice.get();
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
        const left = timeLeft(timer, Date.now());
        this.left = Math.ceil(left / 1000) * 1000;
        this.display = formatTime(left);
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
        this.onToggle();
    }

    private onToggle() {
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

    private onVariantChange(event: Event) {
        const value = (event.target as HTMLInputElement).value;
        if (this.choice.isAllowed(value)) {
            this.variant = value;
            this.choice.set(value);
        }
    }

    private toggleFullscreen() {
        this.fullscreen.toggle().catch(() => undefined);
    }

    private onDisplayKeydown(event: KeyboardEvent) {
        if (this.fullscreen.active) {
            containFocus(event, event.currentTarget as Element);
        }
    }

    /** `onPrimary` is only needed outside the form. */
    private renderActions(onPrimary?: () => void): TemplateResult {
        const { status, duration } = this.timer;
        return actionButtons({
            status, duration, onPrimary, onReset: this.onReset, onAddMinute: this.onAddMinute,
        });
    }

    private view(): TimerView {
        const { duration } = this.timer;
        return {
            display: this.display,
            units: timeUnits(this.left),
            progress: duration ? Math.min(1, this.left / duration) : 0,
        };
    }

    // Everything here stays visible in fullscreen.
    private renderDisplay(): TemplateResult {
        const finished = this.timer.status === 'finished';
        const enableSound = html`<button type="button" data-action="enable-sound" class="btn btn-blue btn-sm"
            @click=${this.onEnableSound}>Enable alarm sound</button>`;
        return html`<section class="ca-display" aria-label="Countdown timer display" data-variant=${this.variant}
            @keydown=${this.onDisplayKeydown}>
            ${fullscreenButton(this.fullscreen.active, this.toggleFullscreen)}
            <div class="ct-screen ct-${this.variant} ${finished ? 'ct-finished' : ''}">
                ${TIMER_VARIANT_RENDERERS[this.variant](this.view())}
                <p class="ct-status" role="status">${finished ? "Time's up!" : ''}</p>
                ${this.alerts.soundBlocked ? enableSound : nothing}
                ${this.fullscreen.active ? this.renderActions(this.onToggle) : nothing}
            </div>
        </section>`;
    }

    private renderSetup(): TemplateResult {
        const locked = this.timer.status === 'running' || this.timer.status === 'paused';
        const { soundOn, notifyChecked, notifyDenied, notifySupported } = this.alerts;
        return html`
            <form class="space-y-4" novalidate @submit=${this.onSubmit}>
                ${durationInputs(this.fields, locked, this.onFieldInput)}
                ${this.renderActions()}
            </form>
            ${presetButtons(this.onPreset)}
            ${alertOptions({
                soundOn, notifyChecked, notifyDenied, notifySupported,
                onSoundChange: this.onSoundChange,
                onNotifyChange: this.onNotifyChange,
            })}`;
    }

    override render() {
        return html`
            ${variantSwitcher({
                name: 'ct-variant',
                variants: TIMER_VARIANTS,
                labels: TIMER_VARIANT_LABELS,
                current: this.variant,
                onChange: this.onVariantChange,
                inert: this.fullscreen.active,
            })}
            <div class="space-y-4">
                ${this.renderDisplay()}
                <div class="space-y-4" ?inert=${this.fullscreen.active}>
                    ${this.renderSetup()}
                    <p class="text-center text-sm text-gray-600 dark:text-gray-400">
                        Start from a link with <code class="whitespace-nowrap">?minutes=5</code>
                        or <code class="whitespace-nowrap">?h=1&m=30&s=15</code>
                    </p>
                </div>
            </div>
        `;
    }
}

declare global {
    interface HTMLElementTagNameMap {
        'countdown-timer': CountdownTimer;
    }
}