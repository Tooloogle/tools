import { LitElement } from 'lit';
import { ChristmasCountdown } from './christmas-countdown.js';

describe('christmas-countdown web component test', () => {
    const componentTag = 'christmas-countdown';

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

    it('should be an instance of ChristmasCountdown', () => {
        const component = document.createElement(componentTag) as ChristmasCountdown;
        expect(component).toBeInstanceOf(ChristmasCountdown);
    });
});
