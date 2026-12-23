import { html } from 'lit';
import { customElement, state } from 'lit/decorators.js';
import { WebComponentBase } from '../_web-component/WebComponentBase.js';
import newYearCountdownStyles from './new-year-countdown.css.js';
import countdownArtStyles from '../_countdown-art/countdown-art.css.js';
import countdownControlsStyles from '../_countdown-art/countdown-controls.css.js';
import { containFocus, fullscreenButton, variantSwitcher } from '../_countdown-art/countdown-controls.js';
import { formatTargetDate, getCountdownParts, getCountdownTotals, getNewYearOccasion } from '../_utils/countdown.js';
import { PersistedChoice } from '../_utils/persisted-choice.js';
import { TickController } from '../_controllers/tick-controller.js';
import { FullscreenController } from '../_controllers/fullscreen-controller.js';
import {
    NEW_YEAR_VARIANTS,
    NEW_YEAR_VARIANT_LABELS,
    NEW_YEAR_VARIANT_RENDERERS,
    NewYearFrame,
    NewYearVariant,
} from './new-year-countdown-variants.js';

export const NEW_YEAR_VARIANT_STORAGE_KEY = 't-new-year-countdown-variant';

@customElement('new-year-countdown')
export class NewYearCountdown extends WebComponentBase {
    static override styles = [
        WebComponentBase.styles, countdownArtStyles, countdownControlsStyles, newYearCountdownStyles,
    ];

    @state() variant: NewYearVariant = 'night-town';

    private readonly choice = new PersistedChoice<NewYearVariant>(
        NEW_YEAR_VARIANT_STORAGE_KEY, NEW_YEAR_VARIANTS, 'night-town');

    private readonly clock = new TickController(this);

    private readonly fullscreen = new FullscreenController(this, {
        target: () => this.renderRoot.querySelector<HTMLElement>('.ca-display'),
    });

    private targetCache: { time: number; date: string; timeZoneName: string } | null = null;

    override connectedCallback() {
        super.connectedCallback();
        this.variant = this.choice.get();
    }

    private readonly onVariantChange = (e: Event) => {
        const value = (e.target as HTMLInputElement).value;
        if (this.choice.isAllowed(value)) {
            this.variant = value;
            this.choice.set(value);
        }
    };

    private readonly toggleFullscreen = () => {
        this.fullscreen.toggle().catch(() => undefined);
    };

    private readonly onDisplayKeydown = (e: KeyboardEvent) => {
        if (this.fullscreen.active) {
            containFocus(e, e.currentTarget as Element);
        }
    };

    private formattedTarget(target: Date) {
        // Intl formatters are comparatively costly and the target changes once a year.
        if (this.targetCache?.time !== target.getTime()) {
            const { date, timeZoneName } = formatTargetDate(target);
            this.targetCache = { time: target.getTime(), date, timeZoneName };
        }

        return this.targetCache;
    }

    private frame(): NewYearFrame {
        const now = this.clock.now;
        const occasion = getNewYearOccasion(now);
        const { date, timeZoneName } = this.formattedTarget(occasion.target);
        return {
            units: getCountdownParts(occasion.target, now),
            totals: getCountdownTotals(occasion.target, now),
            year: occasion.year,
            celebrating: occasion.celebrating,
            date,
            timeZoneName,
        };
    }

    override render() {
        return html`
            ${variantSwitcher({
                name: 'ny-variant',
                variants: NEW_YEAR_VARIANTS,
                labels: NEW_YEAR_VARIANT_LABELS,
                current: this.variant,
                onChange: this.onVariantChange,
                inert: this.fullscreen.active,
            })}
            <section class="ca-display" aria-label="New Year countdown" data-variant=${this.variant}
                @keydown=${this.onDisplayKeydown}>
                ${fullscreenButton(this.fullscreen.active, this.toggleFullscreen)}
                ${NEW_YEAR_VARIANT_RENDERERS[this.variant](this.frame())}
            </section>`;
    }
}

declare global {
    interface HTMLElementTagNameMap {
        'new-year-countdown': NewYearCountdown;
    }
}
