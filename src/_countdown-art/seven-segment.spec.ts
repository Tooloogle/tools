import { render } from 'lit';
import {
    DIGIT_ADVANCE,
    GLYPH_SEGMENTS,
    NARROW_ADVANCE,
    layoutSevenSegment,
    ledCountdown,
    sevenSegment,
} from './seven-segment.js';

function mount(template: unknown): HTMLElement {
    const host = document.createElement('div');
    render(template, host);
    return host;
}

describe('countdown-art seven-segment', () => {
    it('lights the expected segments per digit', () => {
        const host = mount(sevenSegment('8'));
        expect(host.querySelectorAll('.ca-seg-on')).toHaveLength(7);
        expect(host.querySelectorAll('.ca-seg-off')).toHaveLength(0);

        const one = mount(sevenSegment('1'));
        expect(one.querySelectorAll('.ca-seg-on')).toHaveLength(2);
        expect(one.querySelectorAll('.ca-seg-off')).toHaveLength(5);
        expect(Object.keys(GLYPH_SEGMENTS)).toEqual(['0', '1', '2', '3', '4', '5', '6', '7', '8', '9', '-']);
    });

    it('lays out digits, narrow colons and gaps for unsupported characters', () => {
        const { glyphs } = layoutSevenSegment('12:3x4');
        expect(glyphs.map(glyph => glyph.kind)).toEqual(['digit', 'digit', 'colon', 'digit', 'space', 'digit']);
        expect(glyphs[1].x - glyphs[0].x).toBe(DIGIT_ADVANCE);
        expect(glyphs[3].x - glyphs[2].x).toBe(NARROW_ADVANCE);

        const svg = mount(sevenSegment('12:34')).querySelector('svg')!;
        expect(svg.getAttribute('aria-hidden')).toBe('true');
        expect(svg.getAttribute('viewBox')).toBe(`0 0 ${layoutSevenSegment('12:34').width} 100`);
        expect(svg.querySelectorAll('rect')).toHaveLength(2);
    });

    it('renders an LED countdown with a spoken reading and a singular day unit', () => {
        const host = mount(ledCountdown({ days: 1, hours: 7, minutes: 54, seconds: 9 }, { label: 'Time until 2027' }));
        const timer = host.querySelector('[role="timer"]')!;

        expect(timer.querySelector('.ca-sr-only')!.textContent).toBe('Time until 2027: 1 day, 7 hours, 54 minutes, 9 seconds');
        expect(timer.querySelector('.ca-led')!.getAttribute('aria-hidden')).toBe('true');
        expect(timer.querySelector('.ca-led-unit')!.textContent).toBe('DAY');
        expect([...timer.querySelectorAll('svg')].map(el => el.getAttribute('data-text'))).toEqual(['1', '07:54:09']);
    });
});
