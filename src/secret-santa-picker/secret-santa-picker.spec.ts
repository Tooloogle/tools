import { LitElement } from 'lit';
import { SecretSantaPicker } from './secret-santa-picker.js';

describe('secret-santa-picker web component test', () => {
    const componentTag = 'secret-santa-picker';

    afterEach(() => {
        document.body.innerHTML = '';
    });

    it('should render web component', async () => {
        const component = document.createElement(componentTag) as LitElement;
        document.body.appendChild(component);
        await component.updateComplete;
        expect(component).toBeTruthy();
        expect(component.renderRoot).toBeTruthy();
    });

    it('should be an instance of SecretSantaPicker', () => {
        const component = document.createElement(componentTag) as SecretSantaPicker;
        expect(component).toBeInstanceOf(SecretSantaPicker);
    });
});
