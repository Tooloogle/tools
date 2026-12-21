import { html, nothing, svg, TemplateResult } from 'lit';
import { styleMap } from 'lit/directives/style-map.js';
import { round, seededRandom } from './random.js';

export interface ParticleOptions {
    count?: number;
    seed?: number;
}

const SPARKLE_PATH = 'M5 0 L6.2 3.8 L10 5 L6.2 6.2 L5 10 L3.8 6.2 L0 5 L3.8 3.8 Z';

function flake(rand: () => number): TemplateResult {
    const duration = 9 + rand() * 9;
    return html`<span class="ca-flake" style=${styleMap({
        '--x': `${round(rand() * 100)}%`,
        '--s': `${round(2 + rand() * 4)}px`,
        '--y0': `${round(rand() * 100)}%`,
        '--d': `${round(duration)}s`,
        '--delay': `${round(-rand() * duration)}s`,
        '--drift': `${round(rand() * 24 - 12)}px`,
    })}></span>`;
}

function sparkle(rand: () => number): TemplateResult {
    return html`<svg class="ca-sparkle" viewBox="0 0 10 10" focusable="false" style=${styleMap({
        '--x': `${round(rand() * 96)}%`,
        '--y': `${round(rand() * 70)}%`,
        '--s': `${round(8 + rand() * 10)}px`,
        '--d': `${round(1.6 + rand() * 2.4)}s`,
        '--delay': `${round(-rand() * 4)}s`,
    })}><path d=${SPARKLE_PATH}></path></svg>`;
}

/** Falling snow with optional twinkling sparkles; static when motion is reduced. */
export function snowLayer(options: ParticleOptions & { sparkles?: number } = {}): TemplateResult {
    const rand = seededRandom(options.seed ?? 7);
    const flakes = Array.from({ length: options.count ?? 40 }, () => flake(rand));
    const sparkles = Array.from({ length: options.sparkles ?? 0 }, () => sparkle(rand));
    return html`<div class="ca-layer ca-snow ca-motion" aria-hidden="true">${flakes}${sparkles}</div>`;
}

const CONFETTI_COLORS = ['#ff8a1f', '#ffd166', '#ef476f', '#06d6a0', '#4cc9f0', '#b388ff'];

function dot(rand: () => number, clearBand?: [number, number]): TemplateResult {
    let y = rand() * 96;
    if (clearBand) {
        // Map into the space above and below the band so dots never sit behind the digits.
        const [top, bottom] = clearBand;
        const free = top + (96 - bottom);
        const offset = (y / 96) * free;
        y = offset < top ? offset : bottom + (offset - top);
    }

    return html`<span class="ca-dot" style=${styleMap({
        '--x': `${round(rand() * 98)}%`,
        '--y': `${round(y)}%`,
        '--s': `${round(6 + rand() * 14)}px`,
        '--c': CONFETTI_COLORS[Math.floor(rand() * CONFETTI_COLORS.length)],
        '--dx': `${round(rand() * 24 - 12)}px`,
        '--d': `${round(4 + rand() * 5)}s`,
        '--delay': `${round(-rand() * 6)}s`,
    })}></span>`;
}

/**
 * Soft floating confetti dots for the retro LED backdrop. `clearBand` is a
 * vertical [top, bottom] percentage range kept free of dots (the digit row):
 * dots start outside it, and the layer is masked so size or drift never
 * carries one into it.
 */
export function confettiDots(options: ParticleOptions & { clearBand?: [number, number] } = {}): TemplateResult {
    const rand = seededRandom(options.seed ?? 11);
    const dots = Array.from({ length: options.count ?? 28 }, () => dot(rand, options.clearBand));
    const band = options.clearBand
        ? styleMap({ '--ca-band-top': `${options.clearBand[0]}%`, '--ca-band-bottom': `${options.clearBand[1]}%` })
        : nothing;
    return html`<div class="ca-layer ca-confetti ca-motion" aria-hidden="true"
        ?data-clear-band=${Boolean(options.clearBand)} style=${band}>${dots}</div>`;
}

const SNOWFLAKE_ARMS = [0, 60, 120].map(angle => svg`<g transform=${`rotate(${angle} 12 12)`}>
    <path d="M12 2 V22"></path>
    <path d="M9 4.5 L12 7 L15 4.5 M9 19.5 L12 17 L15 19.5"></path>
</g>`);

/** Small inline snowflake that inherits the text color; decorative only. */
export function snowflakeAccent(): TemplateResult {
    return html`<svg class="ca-snowflake ca-motion" viewBox="0 0 24 24" aria-hidden="true" focusable="false"
        fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">
        ${SNOWFLAKE_ARMS}
    </svg>`;
}
