import { html, TemplateResult } from 'lit';
import { bigDigits } from '../_countdown-art/digits.js';
import { ledCountdown } from '../_countdown-art/seven-segment.js';
import { CountdownUnits, describeCountdown } from '../_countdown-art/countdown-units.js';
import { confettiDots } from '../_countdown-art/particles.js';
import { fireworkBursts } from '../_countdown-art/fireworks.js';
import { sceneStage } from '../_countdown-art/stage.js';
import { nightTownScene } from '../_countdown-art/scene-night-town.js';
import { fireworksGlowScene } from '../_countdown-art/scene-fireworks-glow.js';
import { CountdownTotals, formatCountdownSentence } from '../_utils/countdown.js';

export const NEW_YEAR_VARIANTS = ['night-town', 'retro-led', 'text', 'fireworks-glow'] as const;
export type NewYearVariant = typeof NEW_YEAR_VARIANTS[number];

export const NEW_YEAR_VARIANT_LABELS: Record<NewYearVariant, string> = {
    'night-town': 'Night Town',
    'retro-led': 'Retro LED',
    text: 'Text',
    'fireworks-glow': 'Fireworks Glow',
};

/** Everything a variant needs to render one frame. */
export interface NewYearFrame {
    units: CountdownUnits;
    totals: CountdownTotals;
    year: number;
    celebrating: boolean;
    /** e.g. "Friday, 1 January 2027" */
    date: string;
    /** e.g. "India Standard Time" */
    timeZoneName: string;
}

const GOLD_BURSTS = ['#ffd166', '#ffb347', '#ff8fc2', '#fff3c4'];

function timerLabel(year: number): string {
    return `Time until New Year ${year}`;
}

function celebration(year: number, className = 'ny-celebrate'): TemplateResult {
    return html`<p class=${className} role="status">Happy New Year ${year}!</p>`;
}

function targetLine(frame: NewYearFrame): TemplateResult {
    return html`<p class="ny-target">Midnight, ${frame.date} <span class="ny-zone">(${frame.timeZoneName})</span></p>`;
}

export function nightTownVariant(frame: NewYearFrame): TemplateResult {
    const body = frame.celebrating
        ? celebration(frame.year)
        : bigDigits(frame.units, { label: timerLabel(frame.year) });
    return sceneStage('night', [nightTownScene(), fireworkBursts({ count: frame.celebrating ? 7 : 4, top: 40, bottom: 140 })], html`
        <div class="ca-panel ny-panel">
            <p class="ny-kicker">Countdown to</p>
            <p class="ny-title">New Year ${frame.year}</p>
            ${body}
            ${targetLine(frame)}
        </div>`);
}

export function retroLedVariant(frame: NewYearFrame): TemplateResult {
    const body = frame.celebrating
        ? celebration(frame.year, 'ny-celebrate ny-led-celebrate')
        : ledCountdown(frame.units, { label: timerLabel(frame.year) });
    return sceneStage('led', [confettiDots({ count: 46, clearBand: [20, 80] })], html`
        <div class="ny-led">
            <p class="ny-led-head">New Year ${frame.year}</p>
            ${body}
            ${targetLine(frame)}
        </div>`);
}

function totalsList(totals: CountdownTotals): TemplateResult {
    const number = new Intl.NumberFormat();
    const rows: [string, number][] = [
        ['Days', totals.totalDays],
        ['Hours', totals.totalHours],
        ['Minutes', totals.totalMinutes],
        ['Seconds', totals.totalSeconds],
    ];
    const items = rows.map(([label, value]) => html`<div class="ny-total">
        <dt>${label}</dt><dd>${number.format(value)}</dd>
    </div>`);
    return html`<dl class="ny-totals">${items}</dl>`;
}

export function textVariant(frame: NewYearFrame): TemplateResult {
    if (frame.celebrating) {
        return html`<div class="ny-text">${celebration(frame.year, 'ny-celebrate ny-text-celebrate')}${targetLine(frame)}</div>`;
    }

    return html`<div class="ny-text">
        <h2 class="ny-text-title">How long until New Year ${frame.year}?</h2>
        <p class="ny-text-sentence" role="timer" aria-live="off" aria-atomic="true">
            <span class="ca-sr-only">${describeCountdown(frame.units, timerLabel(frame.year))}</span>
            <span aria-hidden="true">${formatCountdownSentence(frame.units)}</span>
        </p>
        <p class="ny-text-or">That is the same as a total of:</p>
        ${totalsList(frame.totals)}
        ${targetLine(frame)}
    </div>`;
}

export function fireworksGlowVariant(frame: NewYearFrame): TemplateResult {
    const body = frame.celebrating
        ? celebration(frame.year)
        : bigDigits(frame.units, { label: timerLabel(frame.year) });
    const bursts = fireworkBursts({ count: frame.celebrating ? 10 : 7, seed: 9, colors: GOLD_BURSTS, top: 30, bottom: 110 });
    return sceneStage('glow', [fireworksGlowScene(), bursts], html`
        <div class="ca-panel ny-panel ny-glow-panel">
            <p class="ny-kicker">Counting down to</p>
            <p class="ny-title ny-glow-title">${frame.year}</p>
            ${body}
            ${targetLine(frame)}
        </div>`);
}

export const NEW_YEAR_VARIANT_RENDERERS: Record<NewYearVariant, (frame: NewYearFrame) => TemplateResult> = {
    'night-town': nightTownVariant,
    'retro-led': retroLedVariant,
    text: textVariant,
    'fireworks-glow': fireworksGlowVariant,
};
