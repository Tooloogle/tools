import { html, svg, SVGTemplateResult, TemplateResult } from 'lit';
import { round, seededRandom } from './random.js';

const SKY = svg`
    <defs>
        <linearGradient id="ca-night-sky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stop-color="#070d2b"></stop>
            <stop offset="0.6" stop-color="#18245f"></stop>
            <stop offset="1" stop-color="#2f3b80"></stop>
        </linearGradient>
    </defs>
    <rect width="800" height="450" fill="url(#ca-night-sky)"></rect>
    <path d="M682 58 a36 36 0 1 0 32 54 a29 29 0 1 1 -32 -54 Z" fill="#fff3c4"></path>`;

function stars(): SVGTemplateResult[] {
    const rand = seededRandom(21);
    return Array.from({ length: 46 }, () => svg`<circle cx=${round(rand() * 800)} cy=${round(rand() * 230)}
        r=${round(0.6 + rand() * 1.3)} fill="#ffffff" opacity=${round(0.4 + rand() * 0.6)}></circle>`);
}

const STARS = stars();

const BACK_HILLS = svg`
    <path d="M0 352 Q200 318 400 344 T800 334 V450 H0 Z" fill="#1a2456"></path>`;

/** [x, width, wallHeight, wall color] for each house, ground at y=404. */
const HOUSES: [number, number, number, string][] = [
    [18, 78, 64, '#3b4a8c'], [104, 64, 84, '#4b3f87'], [176, 86, 58, '#2f5a88'], [270, 70, 76, '#57407e'],
    [480, 74, 70, '#2f5a88'], [656, 66, 88, '#4b3f87'], [732, 70, 62, '#3b4a8c'],
];

const GROUND = 404;

function windowsFor(x: number, width: number, top: number, index: number): SVGTemplateResult[] {
    const cols = width > 74 ? 3 : 2;
    const step = width / (cols + 1);
    return Array.from({ length: cols }, (_, col) => svg`<rect class=${(index + col) % 3 === 0 ? 'ca-window ca-window-twinkle' : 'ca-window'}
        x=${round(x + step * (col + 1) - 6)} y=${top + 16} width="12" height="14" rx="1.5" fill="#ffd36b"
        style=${`--delay:${-((index + col) % 4)}s`}></rect>`);
}

function house([x, width, height, color]: [number, number, number, string], index: number): SVGTemplateResult {
    const top = GROUND - height;
    return svg`<g>
        <rect x=${x} y=${top} width=${width} height=${height} fill=${color}></rect>
        <polygon points=${`${x - 6},${top} ${x + width / 2},${top - 34} ${x + width + 6},${top}`} fill="#1c2350"></polygon>
        <polygon points=${`${x - 6},${top} ${x + width / 2},${top - 34} ${x + width / 2 + 8},${top - 28} ${x + 4},${top}`} fill="#e9eefc"></polygon>
        ${windowsFor(x, width, top, index)}
        <rect x=${x + width / 2 - 8} y=${GROUND - 24} width="16" height="24" rx="2" fill="#24305f"></rect>
    </g>`;
}

const HOUSE_SHAPES = HOUSES.map(house);

/** Clock tower (right of centre, clear of the digits panel) at two minutes to midnight. */
const CLOCK_TOWER = svg`<g transform="translate(196 0)"><g class="ca-tower">
    <rect x="374" y="206" width="56" height="198" fill="#26306a"></rect>
    <polygon points="366,206 402,146 438,206" fill="#1c2350"></polygon>
    <polygon points="366,206 402,146 410,156 378,206" fill="#e9eefc"></polygon>
    <circle cx="402" cy="246" r="20" fill="#fff6dc" stroke="#ffd36b" stroke-width="3"></circle>
    <path d="M402 246 L401 235 M402 246 L398.7 230.4" stroke="#26306a" stroke-width="3" stroke-linecap="round"></path>
    <rect x="390" y="296" width="24" height="30" rx="12" fill="#ffd36b" class="ca-window"></rect>
    <rect x="390" y="350" width="24" height="54" rx="3" fill="#1c2350"></rect>
</g></g>`;

const FOREGROUND = svg`
    <path d="M0 404 H800 V450 H0 Z" fill="#c9d3f5"></path>
    <path d="M0 416 Q200 404 400 418 T800 414 V450 H0 Z" fill="#e6ecff"></path>
    <polygon points="558,404 566,356 574,404" fill="#0f1a40"></polygon>
    <polygon points="634,404 644,346 654,404" fill="#0f1a40"></polygon>`;

/** New Year night town: lit windows, a clock tower and a starry sky. */
export function nightTownScene(): TemplateResult {
    return html`<svg class="ca-scene ca-motion" viewBox="0 0 800 450" preserveAspectRatio="xMidYMax slice"
        aria-hidden="true" focusable="false" data-scene="night-town">
        ${SKY}${STARS}${BACK_HILLS}${HOUSE_SHAPES}${CLOCK_TOWER}${FOREGROUND}
    </svg>`;
}
