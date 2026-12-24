import { html, svg, TemplateResult } from 'lit';
import { CountdownUnits } from '../_countdown-art/countdown-units.js';
import { flipDigits } from '../_countdown-art/digits.js';
import { ledCountdown } from '../_countdown-art/seven-segment.js';

export const TIMER_VARIANTS = ['digital', 'flip', 'retro-led', 'ring'] as const;
export type TimerVariant = typeof TIMER_VARIANTS[number];

export const TIMER_VARIANT_LABELS: Record<TimerVariant, string> = {
    digital: 'Digital',
    flip: 'Flip Clock',
    'retro-led': 'Retro LED',
    ring: 'Ring',
};

export interface TimerView {
    /** "HH:MM:SS" */
    display: string;
    units: CountdownUnits;
    /** Share of the configured duration still left, from 0 to 1. */
    progress: number;
}

const LABEL = 'Time remaining';
const RING_RADIUS = 90;
const RING_LENGTH = 2 * Math.PI * RING_RADIUS;

function digital(view: TimerView): TemplateResult {
    return html`<div class="ct-visual ct-time">
        <div class="ct-digits" role="timer" aria-live="off">${view.display}</div>
    </div>`;
}

function flip(view: TimerView): TemplateResult {
    return html`<div class="ct-visual ct-time">${flipDigits(view.units, { label: LABEL, hideDays: true })}</div>`;
}

function retroLed(view: TimerView): TemplateResult {
    return html`<div class="ct-visual ct-time">${ledCountdown(view.units, { label: LABEL, hideDays: true })}</div>`;
}

function ring(view: TimerView): TemplateResult {
    const circle = svg`<circle class="ct-ring-track" cx="100" cy="100" r=${RING_RADIUS}></circle>
        <circle class="ct-ring-progress" cx="100" cy="100" r=${RING_RADIUS} transform="rotate(-90 100 100)"
            stroke-dasharray=${RING_LENGTH} stroke-dashoffset=${RING_LENGTH * (1 - view.progress)}></circle>`;
    return html`<div class="ct-ring-box ct-time">
        <svg viewBox="0 0 200 200" aria-hidden="true" focusable="false">${circle}</svg>
        <div class="ct-ring-time" role="timer" aria-live="off">${view.display}</div>
    </div>`;
}

export const TIMER_VARIANT_RENDERERS: Record<TimerVariant, (view: TimerView) => TemplateResult> = {
    digital,
    flip,
    'retro-led': retroLed,
    ring,
};
