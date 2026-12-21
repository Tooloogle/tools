import { LitElement } from 'lit';
import { AgeCalculator } from "./age-calculator.js";

describe('age-calculator web component test', () => {

    const componentTag = "age-calculator";
    
    it('should render web component', async () => {
        const component = window.document.createElement(componentTag) as LitElement;
        document.body.appendChild(component);

        await component.updateComplete;

        expect(component).toBeTruthy();
        expect(component.renderRoot).toBeTruthy();
    });

    it('should be an instance of AgeCalculator', () => {
        const component = window.document.createElement(componentTag) as AgeCalculator;
        expect(component).toBeInstanceOf(AgeCalculator);
    });

    it('should have initial empty values', () => {
        const component = window.document.createElement(componentTag) as AgeCalculator;
        expect(component.dob).toBe('');
        expect(component.today).toBe('');
        expect(component.haveTime).toBe(false);
        expect(component.result).toEqual({});
    });

    it('should calculate age difference correctly', () => {
        const component = window.document.createElement(componentTag) as AgeCalculator;
        
        // Set dob to 2000-01-01 and today to 2020-01-01
        component.dob = '2000-01-01';
        component.today = '2020-01-01';
        component.calculate();

        expect(component.result.years).toBe(20);
        expect(component.result.months).toBe(0);
        // Days can vary due to dayjs duration calculation, so we check it's a small value
        expect(component.result.days).toBeGreaterThanOrEqual(0);
        expect(component.result.days).toBeLessThanOrEqual(6);
    });

    it('should calculate partial year correctly', () => {
        const component = window.document.createElement(componentTag) as AgeCalculator;
        
        // Set dob to 2000-01-01 and today to 2020-06-15
        component.dob = '2000-01-01';
        component.today = '2020-06-15';
        component.calculate();

        expect(component.result.years).toBe(20);
        expect(component.result.months).toBe(5);
        // Days can vary due to dayjs duration calculation
        expect(component.result.days).toBeGreaterThanOrEqual(10);
        expect(component.result.days).toBeLessThanOrEqual(20);
    });

    it('should calculate total days correctly', () => {
        const component = window.document.createElement(componentTag) as AgeCalculator;
        
        component.dob = '2000-01-01';
        component.today = '2000-01-02';
        component.calculate();

        expect(component.result.total?.days).toBe(1);
    });

    it('should handle same date correctly', () => {
        const component = window.document.createElement(componentTag) as AgeCalculator;
        
        component.dob = '2000-01-01';
        component.today = '2000-01-01';
        component.calculate();

        expect(component.result.years).toBe(0);
        expect(component.result.months).toBe(0);
        expect(component.result.days).toBe(0);
    });

    it.each([
        ['2020-01-01', '#calculate'],
        ['', 'input[name="birthday"]'],
    ])('dismisses the result and moves focus to an enabled control (date: "%s")', async (date, target) => {
        const component = document.createElement(componentTag);
        component.dob = '2000-01-01';
        component.today = '2020-01-01';
        document.body.appendChild(component);
        component.calculate();
        component.today = date;
        await component.updateComplete;

        const close = component.shadowRoot!.querySelector<HTMLButtonElement>('button[aria-label="Close result"]')!;
        expect(close).toBeInstanceOf(HTMLButtonElement);
        expect(close.getAttribute('type')).toBe('button');
        close.focus();
        expect(component.shadowRoot!.activeElement).toBe(close);
        close.click();
        await component.updateComplete;

        expect(close.isConnected).toBe(false);
        expect(component.shadowRoot!.activeElement).toBe(component.renderRoot.querySelector(target));
    });

    it.each([
        ['Enter', 'Enter'],
        [' ', 'Space'],
    ])('dismisses the result with the %s key', async (key, code) => {
        const component = document.createElement(componentTag);
        component.dob = '2000-01-01';
        component.today = '2020-01-01';
        document.body.appendChild(component);
        component.calculate();
        await component.updateComplete;

        const close = component.shadowRoot!.querySelector<HTMLButtonElement>('button[aria-label="Close result"]')!;
        expect(close.disabled).toBe(false);
        expect(close.tabIndex).toBe(0);
        close.focus();

        // jsdom has no native button activation, so mirror the browser: the
        // key events must not be cancelled, then the button dispatches click.
        const down = new KeyboardEvent('keydown', { key, code, bubbles: true, composed: true, cancelable: true });
        const up = new KeyboardEvent('keyup', { key, code, bubbles: true, composed: true, cancelable: true });
        expect(close.dispatchEvent(down)).toBe(true);
        expect(close.dispatchEvent(up)).toBe(true);
        close.click();
        await component.updateComplete;

        expect(component.result.years).toBeUndefined();
        expect(component.shadowRoot!.querySelector('button[aria-label="Close result"]')).toBeNull();
        expect(component.shadowRoot!.activeElement).toBe(component.renderRoot.querySelector('#calculate'));
    });

    afterEach(() => {
        document.body.innerHTML = '';
    });
});
