import { render } from 'lit';
import { confettiDots, snowflakeAccent, snowLayer } from './particles.js';
import { fireworkBursts } from './fireworks.js';
import { sceneStage } from './stage.js';
import { winterScene } from './scene-winter.js';
import { santaScene } from './scene-santa.js';
import { nightTownScene } from './scene-night-town.js';
import { fireworksGlowScene } from './scene-fireworks-glow.js';

function mount(template: unknown): HTMLElement {
    const host = document.createElement('div');
    render(template, host);
    return host;
}

describe('countdown-art decoration', () => {
    it('builds deterministic, hidden, motion-tagged particle layers', () => {
        const snow = mount(snowLayer({ count: 12, sparkles: 3, seed: 5 }));
        const layer = snow.firstElementChild!;

        expect(layer.getAttribute('aria-hidden')).toBe('true');
        expect(layer.classList.contains('ca-motion')).toBe(true);
        expect(layer.querySelectorAll('.ca-flake')).toHaveLength(12);
        expect(layer.querySelectorAll('.ca-sparkle')).toHaveLength(3);
        expect(mount(snowLayer({ count: 12, sparkles: 3, seed: 5 })).innerHTML).toBe(snow.innerHTML);

        expect(mount(confettiDots({ count: 9 })).querySelectorAll('.ca-dot')).toHaveLength(9);
        const ys = [...mount(confettiDots({ count: 40, clearBand: [25, 75] })).querySelectorAll<HTMLElement>('.ca-dot')]
            .map(el => parseFloat(el.getAttribute('style')!.match(/--y:\s*([\d.]+)%/)![1]));
        expect(ys.every(y => y <= 25 || y >= 75)).toBe(true);
        const masked = mount(confettiDots({ clearBand: [25, 75] })).querySelector<HTMLElement>('.ca-confetti')!;
        expect(masked.hasAttribute('data-clear-band')).toBe(true);
        expect(masked.style.getPropertyValue('--ca-band-top')).toBe('25%');
        expect(masked.style.getPropertyValue('--ca-band-bottom')).toBe('75%');
        expect(mount(confettiDots()).querySelector('.ca-confetti')!.hasAttribute('data-clear-band')).toBe(false);
        expect(mount(fireworkBursts({ count: 4 })).querySelectorAll('.ca-burst')).toHaveLength(4);
        expect(mount(snowflakeAccent()).querySelector('svg')!.getAttribute('aria-hidden')).toBe('true');
    });

    it.each([
        ['winter', winterScene],
        ['santa', santaScene],
        ['night-town', nightTownScene],
        ['fireworks-glow', fireworksGlowScene],
    ])('renders the %s scene as decorative SVG', (name, scene) => {
        const svg = mount(scene()).querySelector('svg')!;
        expect(svg.getAttribute('data-scene')).toBe(name);
        expect(svg.getAttribute('aria-hidden')).toBe('true');
        expect(svg.getAttribute('focusable')).toBe('false');
        expect(svg.querySelector('image, text, foreignObject')).toBeNull();
    });

    it('keeps stage content outside the hidden art layer', () => {
        const host = mount(sceneStage('night', [nightTownScene(), fireworkBursts()], 'Countdown'));
        const stage = host.querySelector('.ca-stage')!;

        expect(stage.classList.contains('ca-theme-night')).toBe(true);
        expect(stage.querySelector('.ca-stage-art')!.getAttribute('aria-hidden')).toBe('true');
        expect(stage.querySelector('.ca-stage-content')!.textContent!.trim()).toBe('Countdown');
    });
});
