import { jest } from '@jest/globals';
import { ChristmasCountdown, CHRISTMAS_VARIANT_STORAGE_KEY } from './christmas-countdown.js';

describe('christmas-countdown web component test', () => {
    const componentTag = 'christmas-countdown';

    async function mount(): Promise<ChristmasCountdown> {
        const component = document.createElement(componentTag) as ChristmasCountdown;
        document.body.appendChild(component);
        await component.updateComplete;
        return component;
    }

    const root = (component: ChristmasCountdown) => component.shadowRoot!;

    beforeEach(() => {
        jest.useFakeTimers();
        jest.setSystemTime(new Date(2026, 11, 21, 12, 0, 0));
    });

    afterEach(async () => {
        document.body.innerHTML = '';
        localStorage.clear();
        jest.useRealTimers();
        // jsdom queues a real setTimeout(0) for every localStorage write; let them run before the
        // environment is torn down so Jest workers can exit promptly.
        await new Promise(resolve => setTimeout(resolve, 0));
    });

    it('should be an instance of ChristmasCountdown', () => {
        expect(document.createElement(componentTag)).toBeInstanceOf(ChristmasCountdown);
    });

    it('defaults to the winter scene with a readable timer and target date', async () => {
        const component = await mount();
        const display = root(component).querySelector('.ca-display')!;

        expect(display.getAttribute('data-variant')).toBe('winter');
        expect(display.querySelector('[data-scene="winter"]')).not.toBeNull();
        expect(display.querySelector('[role="timer"] .ca-sr-only')!.textContent)
            .toBe('Time until Christmas: 3 days, 12 hours, 0 minutes, 0 seconds');
        expect(display.querySelector('.cc-target')!.textContent).toContain('2026');
        expect(display.querySelector('.ca-accent')!.getAttribute('data-unit')).toBe('seconds');
    });

    it('restores a saved variant, ignores invalid ones and saves the new choice', async () => {
        localStorage.setItem(CHRISTMAS_VARIANT_STORAGE_KEY, 'santa-flip');
        let component = await mount();
        expect(root(component).querySelector('[data-scene="santa"]')).not.toBeNull();
        expect(root(component).querySelector('[data-unit="days"] .ca-flip-large')).not.toBeNull();
        component.remove();

        localStorage.setItem(CHRISTMAS_VARIANT_STORAGE_KEY, 'bogus');
        component = await mount();
        expect(component.variant).toBe('winter');

        const radios = [...root(component).querySelectorAll<HTMLInputElement>('input[name="cc-variant"]')];
        expect(radios.map(radio => radio.value)).toEqual(['winter', 'sentence', 'santa-flip']);
        expect(root(component).querySelector('fieldset legend')!.textContent).toBe('Countdown style');

        radios[1].checked = true;
        radios[1].dispatchEvent(new Event('change'));
        await component.updateComplete;

        expect(localStorage.getItem(CHRISTMAS_VARIANT_STORAGE_KEY)).toBe('sentence');
        const sentence = root(component).querySelector('.cc-sentence')!;
        expect(sentence.textContent).toContain('There are only');
        expect(sentence.textContent).toContain('until Christmas!');
        expect(sentence.querySelector('[role="timer"]')).not.toBeNull();
    });

    it('opens fullscreen from every variant and exits with the same button or Escape', async () => {
        const component = await mount();
        for (const value of ['winter', 'sentence', 'santa-flip'] as const) {
            component.variant = value;
            await component.updateComplete;
            const button = root(component).querySelector<HTMLButtonElement>('.ca-fs-button')!;
            expect(button.getAttribute('aria-label')).toBe('Show countdown fullscreen');

            button.click();
            await Promise.resolve();
            await component.updateComplete;
            expect(component.getAttribute('data-fullscreen')).toBe('overlay');
            expect(button.getAttribute('aria-label')).toBe('Exit fullscreen');

            if (value === 'sentence') {
                document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
            } else {
                button.click();
            }

            await Promise.resolve();
            await component.updateComplete;
            expect(component.hasAttribute('data-fullscreen')).toBe(false);
        }
    });

    it('keeps keyboard focus inside the display while fullscreen and restores it on exit', async () => {
        const component = await mount();
        const button = root(component).querySelector<HTMLButtonElement>('.ca-fs-button')!;
        const switcher = root(component).querySelector('.ca-switcher')!;
        const tab = (shiftKey: boolean) => {
            const event = new KeyboardEvent('keydown', { key: 'Tab', shiftKey, bubbles: true, composed: true, cancelable: true });
            button.dispatchEvent(event);
            return event;
        };
        const toggle = async () => {
            button.click();
            await Promise.resolve();
            await component.updateComplete;
        };

        expect(tab(false).defaultPrevented).toBe(false);

        await toggle();
        button.focus();
        expect(switcher.hasAttribute('inert')).toBe(true);
        expect(tab(false).defaultPrevented).toBe(true);
        expect(tab(true).defaultPrevented).toBe(true);
        expect(root(component).activeElement).toBe(button);

        await toggle();
        expect(switcher.hasAttribute('inert')).toBe(false);
        expect(tab(false).defaultPrevented).toBe(false);
    });

    it('celebrates on Christmas Day instead of counting down', async () => {
        jest.setSystemTime(new Date(2026, 11, 25, 9, 30, 0));
        const component = await mount();
        const status = root(component).querySelector('[role="status"]')!;

        expect(status.textContent).toBe('Merry Christmas 2026!');
        expect(root(component).querySelector('[role="timer"]')).toBeNull();
    });
});
