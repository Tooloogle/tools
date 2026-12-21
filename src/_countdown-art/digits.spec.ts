import { render } from 'lit';
import { bigDigits, flipDigits } from './digits.js';
import { describeCountdown } from './countdown-units.js';

const units = { days: 4, hours: 7, minutes: 1, seconds: 9 };

function mount(template: unknown): HTMLElement {
    const host = document.createElement('div');
    render(template, host);
    return host;
}

describe('countdown-art digits', () => {
    it('reads the countdown in plain language with singular units', () => {
        expect(describeCountdown(units, 'Time until Christmas'))
            .toBe('Time until Christmas: 4 days, 7 hours, 1 minute, 9 seconds');
        expect(describeCountdown({ days: -2, hours: NaN, minutes: 0, seconds: 1.9 }))
            .toBe('0 days, 0 hours, 0 minutes, 1 second');
    });

    it('renders big digits as one timer with hidden visuals and accented seconds', () => {
        const host = mount(bigDigits(units, { label: 'Time until Christmas' }));
        const timer = host.querySelector('[role="timer"]')!;

        expect(timer.getAttribute('aria-live')).toBe('off');
        expect(timer.querySelector('.ca-sr-only')!.textContent).toBe(describeCountdown(units, 'Time until Christmas'));
        expect(timer.querySelector('.ca-timer-visual')!.getAttribute('aria-hidden')).toBe('true');

        const values = [...host.querySelectorAll('.ca-big-value')].map(el => el.textContent);
        expect(values).toEqual(['04', '07', '01', '09']);
        expect(host.querySelector('.ca-accent')!.getAttribute('data-unit')).toBe('seconds');
        expect(mount(bigDigits(units, { accentSeconds: false })).querySelector('.ca-accent')).toBeNull();
    });

    it('renders one large days card and two-digit cards for the rest', () => {
        const host = mount(flipDigits({ days: 123, hours: 5, minutes: 40, seconds: 0 }));
        const cards = (unit: string) => [...host.querySelectorAll(`[data-unit="${unit}"] .ca-flip-card`)]
            .map(el => el.textContent!.trim());

        expect(cards('days')).toEqual(['123']);
        expect(host.querySelector('[data-unit="days"] .ca-flip-large')).not.toBeNull();
        expect(cards('hours')).toEqual(['0', '5']);
        expect(cards('minutes')).toEqual(['4', '0']);
        expect(host.querySelector('[data-unit="seconds"]')!.classList.contains('ca-accent')).toBe(true);
    });

    it('replays the flip only on cards whose digit changed', () => {
        const host = document.createElement('div');
        render(flipDigits({ days: 1, hours: 2, minutes: 3, seconds: 40 }), host);
        const before = [...host.querySelectorAll('[data-unit="seconds"] .ca-flip-face')];

        render(flipDigits({ days: 1, hours: 2, minutes: 3, seconds: 41 }), host);
        const after = [...host.querySelectorAll('[data-unit="seconds"] .ca-flip-face')];

        expect(after[0]).toBe(before[0]);
        expect(after[1]).not.toBe(before[1]);
        expect(after[1].textContent).toBe('1');
    });
});
