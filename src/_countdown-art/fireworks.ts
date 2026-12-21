import { html, svg, SVGTemplateResult, TemplateResult } from 'lit';
import { styleMap } from 'lit/directives/style-map.js';
import { round, seededRandom } from './random.js';

export interface FireworkOptions {
    count?: number;
    seed?: number;
    colors?: string[];
    /** Vertical band (viewBox units out of 450) where bursts may appear. */
    top?: number;
    bottom?: number;
}

const DEFAULT_COLORS = ['#ffd166', '#ff8fc2', '#7ee8fa', '#c4b5fd'];
const RAYS = 14;

function rays(radius: number): SVGTemplateResult[] {
    return Array.from({ length: RAYS }, (_, index) => {
        const angle = (index / RAYS) * Math.PI * 2;
        const cos = Math.cos(angle);
        const sin = Math.sin(angle);
        return svg`<line x1=${round(cos * radius * 0.28)} y1=${round(sin * radius * 0.28)}
            x2=${round(cos * radius)} y2=${round(sin * radius)}></line>
            <circle cx=${round(cos * radius * 1.08)} cy=${round(sin * radius * 1.08)} r="2.2"></circle>`;
    });
}

function burst(rand: () => number, colors: string[], top: number, bottom: number): SVGTemplateResult {
    const x = round(90 + rand() * 620);
    const y = round(top + rand() * (bottom - top));
    const radius = 28 + rand() * 38;
    const color = colors[Math.floor(rand() * colors.length)];
    const duration = 2.6 + rand() * 1.8;
    return svg`<g transform=${`translate(${x} ${y})`}>
        <g class="ca-burst" stroke=${color} fill=${color} stroke-width="2.4" stroke-linecap="round"
            style=${styleMap({ '--d': `${round(duration)}s`, '--delay': `${round(-rand() * duration)}s` })}>
            ${rays(radius)}
            <circle r="3.5"></circle>
        </g>
    </g>`;
}

/** Animated firework bursts on a transparent 800×450 layer that covers its stage. */
export function fireworkBursts(options: FireworkOptions = {}): TemplateResult {
    const rand = seededRandom(options.seed ?? 3);
    const colors = options.colors ?? DEFAULT_COLORS;
    const bursts = Array.from({ length: options.count ?? 5 },
        () => burst(rand, colors, options.top ?? 50, options.bottom ?? 190));
    return html`<svg class="ca-layer ca-fireworks ca-motion" viewBox="0 0 800 450" preserveAspectRatio="xMidYMin slice"
        aria-hidden="true" focusable="false">${bursts}</svg>`;
}
