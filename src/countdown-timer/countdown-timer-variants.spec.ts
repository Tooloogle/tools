import { jest } from '@jest/globals';
import { CountdownTimer, TIMER_VARIANT_STORAGE_KEY } from './countdown-timer.js';

describe('countdown-timer styles and fullscreen', () => {
    async function mount(): Promise<CountdownTimer> {
        const component = document.createElement('countdown-timer') as CountdownTimer;
        document.body.appendChild(component);
        await component.updateComplete;
        return component;
    }

    const find = <T extends Element = HTMLElement>(component: CountdownTimer, selector: string) =>
        component.shadowRoot!.querySelector<T & Element>(selector);

    async function click(component: CountdownTimer, selector: string) {
        find(component, selector)!.click();
        await component.updateComplete;
    }

    const choose = (component: CountdownTimer, variant: string) =>
        click(component, `input[name="ct-variant"][value="${variant}"]`);

    beforeEach(() => {
        jest.useFakeTimers();
    });

    afterEach(async () => {
        document.body.innerHTML = '';
        localStorage.clear();
        jest.useRealTimers();
        // Lets jsdom's queued localStorage timers run before the environment is torn down.
        await new Promise(resolve => setTimeout(resolve, 0));
    });

    it('shows the same time in every style, counting hours past a day', async () => {
        const component = await mount();
        const hours = find<HTMLInputElement>(component, 'input[name="hours"]')!;
        hours.value = '30';
        hours.dispatchEvent(new Event('input'));
        await component.updateComplete;
        expect(find(component, '.ct-digits')!.textContent).toBe('30:05:00');

        const reading = 'Time remaining: 30 hours, 5 minutes, 0 seconds';
        await choose(component, 'flip');
        expect(find(component, '.ca-flip [data-unit="days"]')).toBeNull();
        expect(find(component, '.ct-screen .ca-sr-only')!.textContent).toBe(reading);

        await choose(component, 'retro-led');
        expect(find(component, '.ca-led [data-text="30:05:00"]')).not.toBeNull();
        expect(find(component, '.ca-led-unit')).toBeNull();

        await choose(component, 'ring');
        expect(find(component, '.ct-ring-time')!.textContent).toBe('30:05:00');
    });

    it('empties the ring as time passes', async () => {
        const component = await mount();
        await choose(component, 'ring');
        const offset = () => Number(find(component, '.ct-ring-progress')!.getAttribute('stroke-dashoffset'));
        const length = Number(find(component, '.ct-ring-progress')!.getAttribute('stroke-dasharray'));
        expect(offset()).toBe(0);

        await click(component, 'button[data-minutes="1"]');
        jest.advanceTimersByTime(15_000);
        await component.updateComplete;
        expect(offset()).toBeCloseTo(length / 4);
    });

    it('remembers the chosen style and ignores unknown ones', async () => {
        const first = await mount();
        await choose(first, 'ring');
        expect(localStorage.getItem(TIMER_VARIANT_STORAGE_KEY)).toBe('ring');
        first.remove();
        expect((await mount()).variant).toBe('ring');

        localStorage.setItem(TIMER_VARIANT_STORAGE_KEY, 'bogus');
        expect((await mount()).variant).toBe('digital');
    });

    it('offers timer controls inside the fullscreen view only while fullscreen', async () => {
        const component = await mount();
        const inDisplay = '.ca-display button[data-action="primary"]';
        expect(find(component, inDisplay)).toBeNull();

        await click(component, '.ca-fs-button');
        const setupInert = () => find(component, 'form')!.closest('[inert]') !== null;
        expect(setupInert()).toBe(true);
        await click(component, inDisplay);
        expect(component.isRunning).toBe(true);
        await click(component, inDisplay);
        expect(find(component, inDisplay)!.textContent).toBe('Resume');

        await click(component, '.ca-fs-button');
        expect(find(component, inDisplay)).toBeNull();
        expect(setupInert()).toBe(false);
    });
});
