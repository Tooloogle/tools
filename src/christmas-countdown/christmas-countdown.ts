import { html } from 'lit';
import { customElement, state } from 'lit/decorators.js';
import { WebComponentBase } from '../_web-component/WebComponentBase.js';
import christmasCountdownStyles from './christmas-countdown.css.js';
import countdownArtStyles from '../_countdown-art/countdown-art.css.js';
import countdownControlsStyles from '../_countdown-art/countdown-controls.css.js';
import { containFocus, fullscreenButton, variantSwitcher } from '../_countdown-art/countdown-controls.js';
import { formatTargetDate, getChristmasOccasion, getCountdownParts } from '../_utils/countdown.js';
import { PersistedChoice } from '../_utils/persisted-choice.js';
import { TickController } from '../_controllers/tick-controller.js';
import { FullscreenController } from '../_controllers/fullscreen-controller.js';
import {
    CHRISTMAS_VARIANTS,
    CHRISTMAS_VARIANT_LABELS,
    CHRISTMAS_VARIANT_RENDERERS,
    ChristmasFrame,
    ChristmasVariant,
} from './christmas-countdown-variants.js';

export const CHRISTMAS_VARIANT_STORAGE_KEY = 't-christmas-countdown-variant';

@customElement('christmas-countdown')
export class ChristmasCountdown extends WebComponentBase {
    static override styles = [
        WebComponentBase.styles, countdownArtStyles, countdownControlsStyles, christmasCountdownStyles,
    ];

    @state() variant: ChristmasVariant = 'winter';

    private readonly choice = new PersistedChoice<ChristmasVariant>(
        CHRISTMAS_VARIANT_STORAGE_KEY, CHRISTMAS_VARIANTS, 'winter');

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

    private frame(): ChristmasFrame {
        const now = this.clock.now;
        const occasion = getChristmasOccasion(now);
        const { date, timeZoneName } = this.formattedTarget(occasion.target);
        return {
            units: getCountdownParts(occasion.target, now),
            year: occasion.year,
            celebrating: occasion.celebrating,
            date,
            timeZoneName,
        };
    }

    override render() {
        return html`
            ${variantSwitcher({
                name: 'cc-variant',
                variants: CHRISTMAS_VARIANTS,
                labels: CHRISTMAS_VARIANT_LABELS,
                current: this.variant,
                onChange: this.onVariantChange,
                inert: this.fullscreen.active,
            })}
            <section class="ca-display" aria-label="Christmas countdown" data-variant=${this.variant}
                @keydown=${this.onDisplayKeydown}>
                ${fullscreenButton(this.fullscreen.active, this.toggleFullscreen)}
                ${CHRISTMAS_VARIANT_RENDERERS[this.variant](this.frame())}
            </section>`;
    }
}

declare global {
    interface HTMLElementTagNameMap {
        'christmas-countdown': ChristmasCountdown;
    }
}
