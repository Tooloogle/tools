import { LitElement } from 'lit';
import { JsonFormatter } from "./json-formatter.js";

describe('json-formatter web component test', () => {

    const componentTag = "json-formatter";
    
    it('should render web component', async () => {
        const component = window.document.createElement(componentTag) as LitElement;
        document.body.appendChild(component);

        await component.updateComplete;

        expect(component).toBeTruthy();
        expect(component.renderRoot).toBeTruthy();
    });

    it('should be an instance of JsonFormatter', () => {
        const component = window.document.createElement(componentTag) as JsonFormatter;
        expect(component).toBeInstanceOf(JsonFormatter);
    });

    it('links parse errors to the input until it changes and announces successful validation', async () => {
        const component = document.createElement(componentTag);
        document.body.appendChild(component);
        await component.updateComplete;

        const input = component.renderRoot.querySelector('textarea')!;
        const alert = component.renderRoot.querySelector('[role="alert"]')!;
        const status = component.renderRoot.querySelector('[role="status"]')!;
        const validate = [...component.renderRoot.querySelectorAll('button')]
            .find(button => button.textContent === 'Validate')!;

        expect(alert.textContent).toBe('');
        expect(status.textContent).toBe('');
        expect(input.hasAttribute('aria-invalid')).toBe(false);
        expect(input.hasAttribute('aria-describedby')).toBe(false);

        input.value = '{';
        input.dispatchEvent(new Event('input'));
        validate.click();
        await component.updateComplete;

        expect(alert.textContent).toContain('Invalid JSON:');
        expect(input.getAttribute('aria-invalid')).toBe('true');
        expect(input.getAttribute('aria-describedby')).toBe(alert.id);

        input.value = '{}';
        input.dispatchEvent(new Event('input'));
        await component.updateComplete;

        expect(alert.textContent).toBe('');
        expect(input.hasAttribute('aria-invalid')).toBe(false);
        expect(input.hasAttribute('aria-describedby')).toBe(false);

        validate.click();
        await component.updateComplete;

        expect(status.textContent).toContain('Valid JSON');
        expect(input.hasAttribute('aria-invalid')).toBe(false);
        expect(input.hasAttribute('aria-describedby')).toBe(false);
    });

    afterEach(() => {
        document.body.innerHTML = '';
    });
});
