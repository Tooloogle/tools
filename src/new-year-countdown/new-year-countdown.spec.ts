import { LitElement } from 'lit';
import { NewYearCountdown } from './new-year-countdown.js';

describe('new-year-countdown web component test', () => {
    const componentTag = 'new-year-countdown';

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

    it('should be an instance of NewYearCountdown', () => {
        const component = document.createElement(componentTag) as NewYearCountdown;
        expect(component).toBeInstanceOf(NewYearCountdown);
    });
});
