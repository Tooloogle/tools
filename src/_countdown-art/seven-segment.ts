import { html, nothing, svg, SVGTemplateResult, TemplateResult } from 'lit';
import { CountdownUnits, describeCountdown, pad2, wholeUnit } from './countdown-units.js';

type Segment = 'a' | 'b' | 'c' | 'd' | 'e' | 'f' | 'g';

const SEGMENTS: Segment[] = ['a', 'b', 'c', 'd', 'e', 'f', 'g'];
const DIGIT_W = 60;
const DIGIT_H = 100;
const STROKE = 10;
const GAP = 1.5;
const HALF = STROKE / 2;
export const DIGIT_ADVANCE = 74;
export const NARROW_ADVANCE = 28;
/** Room on the left for the italic skew so the first glyph isn't clipped. */
const SKEW_PAD = 11;

function horizontal(y: number, x1: number, x2: number): string {
    const a = x1 + GAP;
    const b = x2 - GAP;
    return `${a},${y} ${a + HALF},${y - HALF} ${b - HALF},${y - HALF} ${b},${y} ${b - HALF},${y + HALF} ${a + HALF},${y + HALF}`;
}

function vertical(x: number, y1: number, y2: number): string {
    const a = y1 + GAP;
    const b = y2 - GAP;
    return `${x},${a} ${x + HALF},${a + HALF} ${x + HALF},${b - HALF} ${x},${b} ${x - HALF},${b - HALF} ${x - HALF},${a + HALF}`;
}

const LEFT = HALF;
const RIGHT = DIGIT_W - HALF;
const TOP = HALF;
const MID = DIGIT_H / 2;
const BOTTOM = DIGIT_H - HALF;

export const SEGMENT_POINTS: Record<Segment, string> = {
    a: horizontal(TOP, LEFT, RIGHT),
    b: vertical(RIGHT, TOP, MID),
    c: vertical(RIGHT, MID, BOTTOM),
    d: horizontal(BOTTOM, LEFT, RIGHT),
    e: vertical(LEFT, MID, BOTTOM),
    f: vertical(LEFT, TOP, MID),
    g: horizontal(MID, LEFT, RIGHT),
};

/** Lit segments per character. */
export const GLYPH_SEGMENTS: Record<string, string> = {
    '0': 'abcdef',
    '1': 'bc',
    '2': 'abdeg',
    '3': 'abcdg',
    '4': 'bcfg',
    '5': 'acdfg',
    '6': 'acdefg',
    '7': 'abc',
    '8': 'abcdefg',
    '9': 'abcdfg',
    '-': 'g',
};

export interface PlacedGlyph {
    char: string;
    kind: 'digit' | 'colon' | 'space';
    x: number;
}

/** Positions each character; anything without a glyph becomes a gap. */
export function layoutSevenSegment(text: string): { glyphs: PlacedGlyph[]; width: number } {
    const glyphs: PlacedGlyph[] = [];
    let x = SKEW_PAD;
    for (const char of text) {
        if (char in GLYPH_SEGMENTS) {
            glyphs.push({ char, kind: 'digit', x });
            x += DIGIT_ADVANCE;
        } else {
            glyphs.push({ char, kind: char === ':' ? 'colon' : 'space', x });
            x += NARROW_ADVANCE;
        }
    }

    return { glyphs, width: Math.max(x - (DIGIT_ADVANCE - DIGIT_W), SKEW_PAD) };
}

function digitGlyph(glyph: PlacedGlyph): SVGTemplateResult {
    const lit = GLYPH_SEGMENTS[glyph.char];
    const polygons = SEGMENTS.map(segment => svg`<polygon
        class=${lit.includes(segment) ? 'ca-seg-on' : 'ca-seg-off'}
        points=${SEGMENT_POINTS[segment]}></polygon>`);
    return svg`<g transform=${`translate(${glyph.x} 0)`}>${polygons}</g>`;
}

function colonGlyph(glyph: PlacedGlyph): SVGTemplateResult {
    const x = glyph.x + (NARROW_ADVANCE - STROKE) / 2 - 7;
    return svg`<g class="ca-seg-on">
        <rect x=${x} y="27" width=${STROKE} height=${STROKE} rx="2"></rect>
        <rect x=${x} y="63" width=${STROKE} height=${STROKE} rx="2"></rect>
    </g>`;
}

/** Inline-SVG seven-segment readout (digits, "-", ":" and spaces); no font needed. */
export function sevenSegment(text: string): TemplateResult {
    const { glyphs, width } = layoutSevenSegment(text);
    const shapes = glyphs.filter(glyph => glyph.kind !== 'space')
        .map(glyph => glyph.kind === 'digit' ? digitGlyph(glyph) : colonGlyph(glyph));
    return html`<svg class="ca-7seg" viewBox=${`0 0 ${width} ${DIGIT_H}`} aria-hidden="true" focusable="false"
        data-text=${text}><g transform="skewX(-6)">${shapes}</g></svg>`;
}

/** Retro LED readout: "12 DAYS 07:54:39", or just the time with `hideDays`. */
export function ledCountdown(
    units: CountdownUnits,
    options: { label?: string; hideDays?: boolean } = {},
): TemplateResult {
    const days = wholeUnit(units.days);
    const time = `${pad2(units.hours)}:${pad2(units.minutes)}:${pad2(units.seconds)}`;
    const dayGroup = html`${sevenSegment(String(days))}
        <span class="ca-led-unit">${days === 1 ? 'DAY' : 'DAYS'}</span>`;
    return html`<div class="ca-timer" role="timer" aria-live="off" aria-atomic="true">
        <span class="ca-sr-only">${describeCountdown(units, options.label, options.hideDays)}</span>
        <div class="ca-led" aria-hidden="true">
            ${options.hideDays ? nothing : dayGroup}
            ${sevenSegment(time)}
        </div>
    </div>`;
}
