import { html } from 'lit';
import { customElement, state } from 'lit/decorators.js';
import { WebComponentBase } from '../_web-component/WebComponentBase.js';
import christmasCountdownStyles from './christmas-countdown.css.js';
import { getCountdownParts, nextOccurrence } from '../_utils/countdown.js';
import { isBrowser } from '../_utils/DomUtils.js';

@customElement('christmas-countdown')
export class ChristmasCountdown extends WebComponentBase {
    static override styles = [WebComponentBase.styles, christmasCountdownStyles];

    @state() private now = new Date();
    private intervalId: number | null = null;

    private get target() {
        if (this.now.getMonth() === 11 && this.now.getDate() === 25) {
            return this.now;
        }

        return nextOccurrence(11, 25, this.now);
    }

    override connectedCallback() {
        super.connectedCallback();
        if (isBrowser()) {
            this.intervalId = window.setInterval(() => { this.now = new Date(); }, 1000);
        }
    }

    override disconnectedCallback() {
        super.disconnectedCallback();
        if (this.intervalId !== null) {
            window.clearInterval(this.intervalId);
            this.intervalId = null;
        }
    }

    override render() {
        const parts = getCountdownParts(this.target, this.now);
        if (parts.done) {
            return html`<p class="text-center text-3xl font-bold text-gray-900 dark:text-gray-100" role="status">Merry Christmas! 🎄</p>`;
        }

        const cells: [number, string][] = [
            [parts.days, 'Days'], [parts.hours, 'Hours'], [parts.minutes, 'Minutes'], [parts.seconds, 'Seconds'],
        ];
        return html`
            <div class="text-gray-900 dark:text-gray-100" role="timer" aria-live="off">
                <div class="grid grid-cols-4 gap-2 text-center">
                    ${cells.map(([value, label]) => html`
                        <div class="card">
                            <div class="text-3xl sm:text-5xl font-mono font-bold">${String(value).padStart(2, '0')}</div>
                            <div class="text-xs sm:text-sm uppercase">${label}</div>
                        </div>`)}
                </div>
            </div>`;
    }
}

declare global {
    interface HTMLElementTagNameMap {
        'christmas-countdown': ChristmasCountdown;
    }
}
