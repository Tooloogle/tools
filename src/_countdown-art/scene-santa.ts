import { html, svg, SVGTemplateResult, TemplateResult } from 'lit';

const BACKDROP = svg`
    <defs>
        <radialGradient id="ca-santa-sky" cx="0.5" cy="0.35" r="0.8">
            <stop offset="0" stop-color="#c8202b"></stop>
            <stop offset="0.55" stop-color="#7d0f19"></stop>
            <stop offset="1" stop-color="#3a0610"></stop>
        </radialGradient>
    </defs>
    <rect width="800" height="450" fill="url(#ca-santa-sky)"></rect>
    <path d="M0 408 Q200 380 400 404 T800 398 V450 H0 Z" fill="#f7fbff"></path>
    <path d="M0 424 Q260 402 520 424 T800 420 V450 H0 Z" fill="#e3edf7"></path>`;

const BULB_COLORS = ['#ffd166', '#06d6a0', '#4cc9f0', '#ff8fc2', '#f8f9fa'];

function bulb(index: number): SVGTemplateResult {
    const x = 30 + index * 58;
    const y = 30 + Math.sin(index * 0.9) * 10 + 10;
    return svg`<g>
        <rect x=${x - 3} y=${y - 6} width="6" height="6" fill="#2b2b2b"></rect>
        <ellipse class="ca-bulb" cx=${x} cy=${y + 5} rx="5" ry="8" fill=${BULB_COLORS[index % BULB_COLORS.length]}
            style=${`--delay:${-(index % 5) * 0.6}s`}></ellipse>
    </g>`;
}

const BULBS = Array.from({ length: 14 }, (_, index) => bulb(index));

const LIGHT_STRING = svg`<g class="ca-motion">
    <path d="M0 34 Q60 52 120 36 T240 40 T360 34 T480 42 T600 36 T720 40 T800 34" fill="none" stroke="#2b2b2b" stroke-width="2"></path>
    ${BULBS}
</g>`;

/** Original stylised Santa: rounded face, cloud beard, hat with pom-pom. */
const SANTA = svg`<g transform="translate(-40 64)">
    <ellipse cx="160" cy="470" rx="140" ry="122" fill="#d62828"></ellipse>
    <rect x="148" y="372" width="24" height="80" fill="#f7fbff"></rect>
    <circle cx="160" cy="300" r="50" fill="#f6c39d"></circle>
    <path d="M102 300 Q98 384 160 404 Q222 384 218 300 Q202 344 160 348 Q118 344 102 300 Z" fill="#ffffff"></path>
    <ellipse cx="143" cy="320" rx="19" ry="9" fill="#f1f3f5"></ellipse>
    <ellipse cx="177" cy="320" rx="19" ry="9" fill="#f1f3f5"></ellipse>
    <circle cx="160" cy="310" r="8" fill="#e98a6b"></circle>
    <circle cx="128" cy="306" r="9" fill="#f4978e" opacity="0.6"></circle>
    <circle cx="192" cy="306" r="9" fill="#f4978e" opacity="0.6"></circle>
    <path d="M136 292 q8 -7 16 0 M168 292 q8 -7 16 0" fill="none" stroke="#3b2a20" stroke-width="3" stroke-linecap="round"></path>
    <g transform="translate(320 0) scale(-1 1)">
        <!-- Mirrored so the hat tip and pom-pom curl away from the centred digits panel. -->
        <path d="M108 268 Q146 186 228 200 Q262 210 272 246 Q244 222 218 230 Q204 252 214 268 Z" fill="#d62828"></path>
        <circle cx="274" cy="250" r="14" fill="#ffffff"></circle>
    </g>
    <rect x="96" y="258" width="128" height="24" rx="12" fill="#ffffff"></rect>
</g>`;

const GIFT_SACK = svg`<g transform="translate(610 300)">
    <path d="M20 120 Q0 60 40 30 Q70 10 110 30 Q150 60 130 120 Z" fill="#8a5a2b"></path>
    <path d="M44 32 Q75 18 106 32" fill="none" stroke="#5c3a1a" stroke-width="5" stroke-linecap="round"></path>
    <rect x="52" y="0" width="40" height="34" rx="3" fill="#06d6a0"></rect>
    <rect x="68" y="0" width="8" height="34" fill="#ffd166"></rect>
    <rect x="92" y="10" width="30" height="26" rx="3" fill="#4cc9f0"></rect>
    <rect x="104" y="10" width="6" height="26" fill="#f8f9fa"></rect>
</g>`;

/** Santa scene on a warm red backdrop; pair with `snowLayer({ sparkles })`. */
export function santaScene(): TemplateResult {
    return html`<svg class="ca-scene" viewBox="0 0 800 450" preserveAspectRatio="xMidYMax slice"
        aria-hidden="true" focusable="false" data-scene="santa">
        ${BACKDROP}${LIGHT_STRING}${GIFT_SACK}${SANTA}
    </svg>`;
}
