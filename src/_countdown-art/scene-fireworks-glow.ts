import { html, svg, TemplateResult } from 'lit';

const SKY = svg`
    <defs>
        <linearGradient id="ca-glow-sky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stop-color="#04061a"></stop>
            <stop offset="0.5" stop-color="#170f3d"></stop>
            <stop offset="1" stop-color="#3a1238"></stop>
        </linearGradient>
        <radialGradient id="ca-glow-horizon" cx="0.5" cy="1" r="0.6">
            <stop offset="0" stop-color="#ffb347" stop-opacity="0.45"></stop>
            <stop offset="1" stop-color="#ffb347" stop-opacity="0"></stop>
        </radialGradient>
    </defs>
    <rect width="800" height="450" fill="url(#ca-glow-sky)"></rect>
    <rect width="800" height="450" fill="url(#ca-glow-horizon)"></rect>`;

/** Low city skyline silhouette so the glow reads as a real horizon. */
const SKYLINE = svg`<path fill="#05060f" d="M0 450 V402 H40 V380 H70 V396 H96 V366 H120 V352 H134 V366 H160 V392 H198 V376
    H226 V398 H262 V360 H282 V344 H296 V360 H318 V388 H350 V372 H384 V394 H420 V356 H446 V340 H458 V356 H484 V384
    H520 V368 H548 V392 H584 V362 H604 V348 H620 V362 H646 V390 H680 V374 H712 V396 H748 V370 H772 V388 H800 V450 Z"></path>`;

/** Deep night gradient with a warm horizon; pair with `fireworkBursts()` and gold digits. */
export function fireworksGlowScene(): TemplateResult {
    return html`<svg class="ca-scene" viewBox="0 0 800 450" preserveAspectRatio="xMidYMax slice"
        aria-hidden="true" focusable="false" data-scene="fireworks-glow">${SKY}${SKYLINE}</svg>`;
}
