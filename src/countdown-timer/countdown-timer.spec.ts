import { jest } from '@jest/globals';
import { CountdownTimer } from "./countdown-timer.js";

describe('countdown-timer web component test', () => {

    const componentTag = "countdown-timer";

    async function mount(): Promise<CountdownTimer> {
        const component = document.createElement(componentTag) as CountdownTimer;
        document.body.appendChild(component);
        await component.updateComplete;
        return component;
    }

    const find = <T extends Element = HTMLButtonElement>(component: CountdownTimer, selector: string) =>
        component.shadowRoot!.querySelector<T & Element>(selector)!;

    async function click(component: CountdownTimer, selector: string) {
        find(component, selector).click();
        await component.updateComplete;
    }

    async function advance(component: CountdownTimer, ms: number) {
        jest.advanceTimersByTime(ms);
        await component.updateComplete;
    }

    const primary = 'button[type="submit"]';

    beforeEach(() => {
        jest.useFakeTimers();
    });

    afterEach(() => {
        document.body.innerHTML = '';
        jest.useRealTimers();
        window.history.replaceState({}, '', '/');
    });

    it('should be an instance of CountdownTimer', () => {
        expect(document.createElement(componentTag)).toBeInstanceOf(CountdownTimer);
    });

    it('counts a typed duration through pause, resume and finish', async () => {
        const component = await mount();
        const seconds = find<HTMLInputElement>(component, 'input[name="seconds"]');
        find<HTMLInputElement>(component, 'input[name="minutes"]').value = '0';
        find<HTMLInputElement>(component, 'input[name="minutes"]').dispatchEvent(new Event('input'));
        seconds.value = '3';
        seconds.dispatchEvent(new Event('input'));

        await click(component, primary);
        expect(component.display).toBe('00:00:03');
        await advance(component, 1000);
        await click(component, primary);
        await advance(component, 10_000);
        expect(component.display).toBe('00:00:02');
        expect(find(component, primary).textContent!.trim()).toBe('Resume');

        await click(component, primary);
        await advance(component, 2000);
        expect(component.display).toBe('00:00:00');
        expect(component.isRunning).toBe(false);
        expect(find(component, '[role="status"]').textContent).toBe("Time's up!");
        expect(jest.getTimerCount()).toBe(0);
    });

    it('starts a preset at its full length and resets to it', async () => {
        const component = await mount();
        await click(component, 'button[data-minutes="1"]');
        expect(component.display).toBe('00:01:00');
        await advance(component, 5000);
        await click(component, 'button[data-action="reset"]');

        expect(component.display).toBe('00:01:00');
        expect(component.isRunning).toBe(false);
    });

    it('starts from query parameters, including hours', async () => {
        window.history.replaceState({}, '', '/?h=1&m=30&s=15');
        const component = await mount();

        expect(component.display).toBe('01:30:15');
        expect(component.isRunning).toBe(true);
    });

    it('ignores invalid query parameters', async () => {
        window.history.replaceState({}, '', '/?m=abc&s=-5');
        const component = await mount();

        expect(component.display).toBe('00:05:00');
        expect(component.isRunning).toBe(false);
    });

    it('stops ticking while detached and catches up when re-attached', async () => {
        const component = await mount();
        await click(component, 'button[data-minutes="1"]');
        component.remove();
        expect(jest.getTimerCount()).toBe(0);

        jest.advanceTimersByTime(20_000);
        document.body.appendChild(component);
        expect(component.display).toBe('00:00:40');
    });
});
