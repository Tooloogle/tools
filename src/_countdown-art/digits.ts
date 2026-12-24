import { html, TemplateResult } from 'lit';
import { keyed } from 'lit/directives/keyed.js';
import {
    CountdownUnits,
    UnitKey,
    UNIT_KEYS,
    UNIT_LABELS,
    UNIT_SHORT_LABELS,
    describeCountdown,
    pad2,
    unitKeys,
    wholeUnit,
} from './countdown-units.js';

export interface DigitOptions {
    /** Prefix for the screen-reader reading, e.g. "Time until Christmas". */
    label?: string;
    /** Highlight the seconds group with `--ca-accent`. Defaults to true. */
    accentSeconds?: boolean;
}

export interface FlipOptions extends DigitOptions {
    hideDays?: boolean;
}

/**
 * Shared timer wrapper: assistive tech gets one plain-language reading while
 * the large visual digits are hidden from it, so split flip cards are never
 * read digit by digit.
 */
export function timerFrame(
    units: CountdownUnits,
    visual: TemplateResult,
    label?: string,
    hideDays?: boolean,
): TemplateResult {
    return html`<div class="ca-timer" role="timer" aria-live="off" aria-atomic="true">
        <span class="ca-sr-only">${describeCountdown(units, label, hideDays)}</span>
        <div class="ca-timer-visual" aria-hidden="true">${visual}</div>
    </div>`;
}

function groupClass(base: string, key: UnitKey, accentSeconds: boolean): string {
    return accentSeconds && key === 'seconds' ? `${base} ca-accent` : base;
}

function unitLabel(key: UnitKey): TemplateResult {
    return html`<span class="ca-label"><span class="ca-label-long">${UNIT_LABELS[key]}</span><span
        class="ca-label-short">${UNIT_SHORT_LABELS[key]}</span></span>`;
}

function bigGroup(key: UnitKey, value: string, accentSeconds: boolean): TemplateResult {
    return html`<div class=${groupClass('ca-group', key, accentSeconds)} data-unit=${key}>
        <span class="ca-big-value">${value}</span>
        ${unitLabel(key)}
    </div>`;
}

/** Large digits in one row with small uppercase labels. */
export function bigDigits(units: CountdownUnits, options: DigitOptions = {}): TemplateResult {
    const accentSeconds = options.accentSeconds ?? true;
    const groups = UNIT_KEYS.map(key => bigGroup(key, pad2(units[key]), accentSeconds));
    return timerFrame(units, html`<div class="ca-big">${groups}</div>`, options.label);
}

function flipCard(slot: string, char: string): TemplateResult {
    // Re-keying on the value recreates the face so its flip animation replays.
    return html`<span class="ca-flip-card">${keyed(`${slot}:${char}`, html`<span class="ca-flip-face">${char}</span>`)}</span>`;
}

function flipGroup(key: UnitKey, chars: string[], accentSeconds: boolean): TemplateResult {
    const cards = chars.map((char, index) => flipCard(`${key}${index}`, char));
    const cardsClass = key === 'days' ? 'ca-flip-cards ca-flip-large' : 'ca-flip-cards';
    return html`<div class=${groupClass('ca-flip-group', key, accentSeconds)} data-unit=${key}>
        <div class=${cardsClass}>${cards}</div>
        ${unitLabel(key)}
    </div>`;
}

/** Flip-clock cards: one large card for days, two-digit cards for the rest. */
export function flipDigits(units: CountdownUnits, options: FlipOptions = {}): TemplateResult {
    const accentSeconds = options.accentSeconds ?? true;
    const groups = unitKeys(options.hideDays).map(key => key === 'days'
        ? flipGroup(key, [String(wholeUnit(units.days))], accentSeconds)
        : flipGroup(key, [...pad2(units[key])], accentSeconds));
    return timerFrame(units, html`<div class="ca-flip">${groups}</div>`, options.label, options.hideDays);
}
