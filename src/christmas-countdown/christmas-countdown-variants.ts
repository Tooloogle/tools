import { html, svg, TemplateResult } from 'lit';
import { bigDigits, flipDigits, timerFrame } from '../_countdown-art/digits.js';
import { CountdownUnits, UNIT_KEYS, wholeUnit } from '../_countdown-art/countdown-units.js';
import { snowflakeAccent, snowLayer } from '../_countdown-art/particles.js';
import { sceneStage } from '../_countdown-art/stage.js';
import { winterScene } from '../_countdown-art/scene-winter.js';
import { santaScene } from '../_countdown-art/scene-santa.js';

export const CHRISTMAS_VARIANTS = ['winter', 'sentence', 'santa-flip'] as const;
export type ChristmasVariant = typeof CHRISTMAS_VARIANTS[number];

export const CHRISTMAS_VARIANT_LABELS: Record<ChristmasVariant, string> = {
    winter: 'Winter scene',
    sentence: 'Sentence',
    'santa-flip': 'Santa flip clock',
};

/** Everything a variant needs to render one frame. */
export interface ChristmasFrame {
    units: CountdownUnits;
    year: number;
    celebrating: boolean;
    /** e.g. "Friday, 25 December 2026" */
    date: string;
    /** e.g. "India Standard Time" */
    timeZoneName: string;
}

const TIMER_LABEL = 'Time until Christmas';

function celebration(year: number): TemplateResult {
    return html`<p class="cc-celebrate" role="status">Merry Christmas ${year}!</p>`;
}

function targetLine(frame: ChristmasFrame): TemplateResult {
    return html`<p class="cc-target">Time until ${frame.date} <span class="cc-zone">(${frame.timeZoneName})</span></p>`;
}

export function winterVariant(frame: ChristmasFrame): TemplateResult {
    const body = frame.celebrating ? celebration(frame.year) : bigDigits(frame.units, { label: TIMER_LABEL });
    return sceneStage('winter', [winterScene(), snowLayer({ count: 36 })], html`
        <div class="ca-panel cc-panel">
            <p class="cc-script cc-title">Christmas Countdown</p>
            ${body}
            ${targetLine(frame)}
        </div>`);
}

const SENTENCE_UNITS: Record<string, [string, string]> = {
    days: ['day', 'days'], hours: ['hour', 'hours'], minutes: ['minute', 'minutes'], seconds: ['second', 'seconds'],
};

function sentenceValues(units: CountdownUnits): TemplateResult {
    const parts = UNIT_KEYS.map(key => {
        const value = wholeUnit(units[key]);
        const [one, many] = SENTENCE_UNITS[key];
        return html`<span class=${key === 'seconds' ? 'cc-unit ca-accent' : 'cc-unit'}><b>${value}</b> ${value === 1 ? one : many}</span>`;
    });
    return html`<p class="cc-sentence-values">${parts}</p>`;
}

export function sentenceVariant(frame: ChristmasFrame): TemplateResult {
    const body = frame.celebrating
        ? celebration(frame.year)
        : html`
            <p class="cc-script cc-sentence-lead">${snowflakeAccent()} There are only ${snowflakeAccent()}</p>
            ${timerFrame(frame.units, sentenceValues(frame.units))}
            <p class="cc-script cc-sentence-lead">until Christmas!</p>`;
    return html`<div class="cc-sentence">
        ${snowLayer({ count: 22, seed: 4 })}
        <div class="cc-sentence-body">${body}${targetLine(frame)}</div>
    </div>`;
}

const CALENDAR_ICON = svg`<rect x="3" y="5" width="18" height="16" rx="2"></rect><path d="M3 10h18M8 3v4M16 3v4"></path>`;
const ZONE_ICON = svg`<circle cx="12" cy="12" r="9"></circle><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"></path>`;

function icon(paths: unknown): TemplateResult {
    return html`<svg class="cc-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="none"
        stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${paths}</svg>`;
}

export function santaFlipVariant(frame: ChristmasFrame): TemplateResult {
    const body = frame.celebrating ? celebration(frame.year) : flipDigits(frame.units, { label: TIMER_LABEL });
    return sceneStage('santa', [santaScene(), snowLayer({ count: 44, sparkles: 10, seed: 13 })], html`
        <div class="ca-panel cc-panel">
            <span class="cc-badge">Holiday</span>
            <p class="cc-kicker">How many days until</p>
            <p class="cc-headline">Christmas Day ${frame.year}</p>
            <p class="cc-meta">
                <span>${icon(CALENDAR_ICON)}${frame.date}</span>
                <span>${icon(ZONE_ICON)}${frame.timeZoneName}</span>
            </p>
            ${body}
        </div>`);
}

export const CHRISTMAS_VARIANT_RENDERERS: Record<ChristmasVariant, (frame: ChristmasFrame) => TemplateResult> = {
    winter: winterVariant,
    sentence: sentenceVariant,
    'santa-flip': santaFlipVariant,
};
