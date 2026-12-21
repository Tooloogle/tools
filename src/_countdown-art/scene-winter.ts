import { html, svg, SVGTemplateResult, TemplateResult } from 'lit';

/** [x, baseY, height] for the background pine row. */
const PINES: [number, number, number][] = [
    [30, 362, 70], [70, 356, 92], [118, 366, 62], [210, 352, 84], [250, 360, 58],
    [330, 350, 76], [470, 352, 70], [520, 344, 96], [566, 356, 64], [780, 348, 78],
];

function pine([x, base, height]: [number, number, number]): SVGTemplateResult {
    const w = height * 0.5;
    const tier = height / 3;
    return svg`<g>
        <rect x=${x - 3} y=${base - 6} width="6" height="10" fill="#4a3424"></rect>
        <polygon points=${`${x - w / 2},${base - 4} ${x},${base - tier * 1.6} ${x + w / 2},${base - 4}`} fill="#1d4d4f"></polygon>
        <polygon points=${`${x - w * 0.4},${base - tier} ${x},${base - tier * 2.4} ${x + w * 0.4},${base - tier}`} fill="#235e5b"></polygon>
        <polygon points=${`${x - w * 0.3},${base - tier * 1.9} ${x},${base - height} ${x + w * 0.3},${base - tier * 1.9}`} fill="#2a6f69"></polygon>
        <path d=${`M${x - w * 0.3} ${base - tier * 1.9} L${x} ${base - height} L${x + w * 0.1} ${base - height * 0.85} Z`} fill="#eaf4fb" opacity="0.75"></path>
    </g>`;
}

const SKY = svg`
    <defs>
        <linearGradient id="ca-winter-sky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stop-color="#0d2340"></stop>
            <stop offset="0.55" stop-color="#2f5f86"></stop>
            <stop offset="1" stop-color="#9cc3da"></stop>
        </linearGradient>
    </defs>
    <rect width="800" height="450" fill="url(#ca-winter-sky)"></rect>
    <circle cx="660" cy="78" r="26" fill="#fdf6e3" opacity="0.92"></circle>
    <circle cx="660" cy="78" r="40" fill="#fdf6e3" opacity="0.12"></circle>`;

const MOUNTAINS = svg`
    <polygon points="0,300 90,196 170,262 262,150 362,252 452,172 560,262 652,160 742,236 800,204 800,450 0,450" fill="#5b7ea2"></polygon>
    <polygon points="238,178 262,150 288,182 274,176 262,188 250,176" fill="#eef5fb"></polygon>
    <polygon points="430,196 452,172 476,198 463,193 452,202 441,193" fill="#eef5fb"></polygon>
    <polygon points="628,188 652,160 678,190 665,185 652,196 640,185" fill="#eef5fb"></polygon>
    <polygon points="0,334 118,262 222,322 334,246 444,322 546,268 662,334 800,276 800,450 0,450" fill="#3e5f85"></polygon>`;

const HILLS = svg`
    <path d="M0 362 Q150 324 300 356 T600 350 T800 342 V450 H0 Z" fill="#dce9f4"></path>
    <path d="M0 402 Q210 364 420 396 T800 386 V450 H0 Z" fill="#f7fbff"></path>`;

const BAUBLES: [number, number, string][] = [
    [640, 330, '#e63946'], [676, 318, '#ffd166'], [700, 352, '#4cc9f0'], [652, 372, '#ffd166'],
    [690, 384, '#e63946'], [622, 390, '#4cc9f0'], [668, 286, '#4cc9f0'], [712, 392, '#ffd166'],
];
const BAUBLE_SHAPES = BAUBLES.map(([cx, cy, fill]) => svg`<circle cx=${cx} cy=${cy} r="6" fill=${fill}></circle>`);
const PINE_SHAPES = PINES.map(pine);

const TREE = svg`
    <rect x="658" y="396" width="16" height="22" fill="#6b4226"></rect>
    <polygon points="596,402 666,300 736,402" fill="#17603f"></polygon>
    <polygon points="610,350 666,262 722,350" fill="#1d7049"></polygon>
    <polygon points="626,304 666,236 706,304" fill="#238052"></polygon>
    <path d="M630 300 Q666 318 702 296 M616 346 Q666 368 716 342 M604 392 Q666 414 728 388"
        fill="none" stroke="#f6d365" stroke-width="3" stroke-linecap="round"></path>
    ${BAUBLE_SHAPES}
    <polygon points="666,214 672,230 689,230 675,240 680,256 666,246 652,256 657,240 643,230 660,230" fill="#ffd166"></polygon>`;

const GIFTS = svg`
    <rect x="580" y="384" width="42" height="32" rx="3" fill="#e63946"></rect>
    <rect x="597" y="384" width="8" height="32" fill="#ffd166"></rect>
    <rect x="580" y="396" width="42" height="7" fill="#ffd166"></rect>
    <ellipse cx="594" cy="381" rx="8" ry="5" fill="#ffd166"></ellipse>
    <ellipse cx="608" cy="381" rx="8" ry="5" fill="#ffd166"></ellipse>
    <rect x="704" y="392" width="36" height="26" rx="3" fill="#4361ee"></rect>
    <rect x="718" y="392" width="7" height="26" fill="#f1faee"></rect>
    <rect x="742" y="398" width="28" height="20" rx="3" fill="#2a9d8f"></rect>
    <rect x="753" y="398" width="6" height="20" fill="#ffd166"></rect>`;

/** Winter evening: mountains, pines, snow hills and a decorated tree with gifts. */
export function winterScene(): TemplateResult {
    return html`<svg class="ca-scene" viewBox="0 0 800 450" preserveAspectRatio="xMidYMax slice"
        aria-hidden="true" focusable="false" data-scene="winter">
        ${SKY}${MOUNTAINS}${PINE_SHAPES}${HILLS}${TREE}${GIFTS}
    </svg>`;
}
