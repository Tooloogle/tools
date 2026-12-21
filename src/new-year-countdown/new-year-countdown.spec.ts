import { jest } from '@jest/globals';
import { NewYearCountdown, NEW_YEAR_VARIANT_STORAGE_KEY } from './new-year-countdown.js';

describe('new-year-countdown web component test', () => {
    const componentTag = 'new-year-countdown';

    async function mount(): Promise<NewYearCountdown> {
        const component = document.createElement(componentTag) as NewYearCountdown;
        document.body.appendChild(component);
        await component.updateComplete;
        return component;
    }

    const root = (component: NewYearCountdown) => component.shadowRoot!;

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

    it('should be an instance of NewYearCountdown', () => {
        expect(document.createElement(componentTag)).toBeInstanceOf(NewYearCountdown);
    });

    it('defaults to Night Town with a readable timer and target date', async () => {
        const component = await mount();
        const display = root(component).querySelector('.ca-display')!;

        expect(display.getAttribute('data-variant')).toBe('night-town');
        expect(display.querySelector('[data-scene="night-town"]')).not.toBeNull();
        expect(display.querySelector('[role="timer"] .ca-sr-only')!.textContent)
            .toBe('Time until New Year 2027: 10 days, 12 hours, 0 minutes, 0 seconds');
        expect(display.querySelector('.ny-title')!.textContent).toBe('New Year 2027');
        expect(display.querySelector('.ny-target')!.textContent).toContain('2027');
    });

    it('restores a saved variant, ignores invalid ones and saves the new choice', async () => {
        localStorage.setItem(NEW_YEAR_VARIANT_STORAGE_KEY, 'retro-led');
        let component = await mount();
        expect(root(component).querySelector('.ca-led [data-text="10"]')).not.toBeNull();
        expect(root(component).querySelector('.ca-led [data-text="12:00:00"]')).not.toBeNull();
        component.remove();

        localStorage.setItem(NEW_YEAR_VARIANT_STORAGE_KEY, 'bogus');
        component = await mount();
        expect(component.variant).toBe('night-town');

        const radios = [...root(component).querySelectorAll<HTMLInputElement>('input[name="ny-variant"]')];
        expect(radios.map(radio => radio.value)).toEqual(['night-town', 'retro-led', 'text', 'fireworks-glow']);

        radios[3].checked = true;
        radios[3].dispatchEvent(new Event('change'));
        await component.updateComplete;

        expect(localStorage.getItem(NEW_YEAR_VARIANT_STORAGE_KEY)).toBe('fireworks-glow');
        expect(root(component).querySelector('[data-scene="fireworks-glow"]')).not.toBeNull();
    });

    it('shows a sentence and independent totals in the Text variant', async () => {
        localStorage.setItem(NEW_YEAR_VARIANT_STORAGE_KEY, 'text');
        const component = await mount();
        const text = root(component).querySelector('.ny-text')!;

        expect(text.querySelector('[role="timer"] [aria-hidden="true"]')!.textContent)
            .toBe('10 days, 12 hours, 0 minutes, 0 seconds');
        const totals = [...text.querySelectorAll('.ny-total dd')].map(dd => dd.textContent!.replace(/\D/g, ''));
        expect(totals).toEqual(['10', '252', '15120', '907200']);
    });

    it('opens fullscreen from every variant and exits with the same button or Escape', async () => {
        const component = await mount();
        for (const value of ['night-town', 'retro-led', 'text', 'fireworks-glow'] as const) {
            component.variant = value;
            await component.updateComplete;
            const button = root(component).querySelector<HTMLButtonElement>('.ca-fs-button')!;
            expect(button.getAttribute('aria-label')).toBe('Show countdown fullscreen');

            button.click();
            await Promise.resolve();
            await component.updateComplete;
            expect(component.getAttribute('data-fullscreen')).toBe('overlay');
            expect(button.getAttribute('aria-label')).toBe('Exit fullscreen');

            if (value === 'text') {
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

    it('celebrates on 1-2 January, then counts down to the following year', async () => {
        jest.setSystemTime(new Date(2027, 0, 2, 22, 0, 0));
        let component = await mount();
        expect(root(component).querySelector('[role="status"]')!.textContent).toBe('Happy New Year 2027!');
        expect(root(component).querySelector('[role="timer"]')).toBeNull();
        component.remove();

        jest.setSystemTime(new Date(2027, 0, 3, 0, 0, 0));
        component = await mount();
        expect(root(component).querySelector('[role="status"]')).toBeNull();
        expect(root(component).querySelector('.ny-title')!.textContent).toBe('New Year 2028');
    });
});
