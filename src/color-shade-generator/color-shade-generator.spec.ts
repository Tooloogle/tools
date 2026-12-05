import { LitElement } from 'lit';
import { ColorShadeGenerator } from './color-shade-generator.js';

describe('ColorShadeGenerator', () => {
    let element: ColorShadeGenerator;

    beforeEach(async () => {
        element = await fixture(
            html`<color-shade-generator></color-shade-generator>`
        );
    });

    it('should create the component', () => {
        expect(element).to.exist;
    });

    it('should render the component heading', () => {
        const heading = element.shadowRoot?.querySelector('h1');

        expect(heading?.textContent).to.contain(
            'Color Shade Generator'
        );
    });

    it('should generate color tints', () => {
        const tints = element.shadowRoot?.querySelectorAll(
            'section'
        );

        expect(tints?.length).to.be.greaterThan(0);
    });

    it('should generate color shades', () => {
        const text = element.shadowRoot?.textContent;

        expect(text).to.contain('Color Shades');
    });

    it('should generate color tones', () => {
        const text = element.shadowRoot?.textContent;

        expect(text).to.contain('Color Tones');
    });

    it('should render the reset button', () => {
        const button = element.shadowRoot?.querySelector('button');

        expect(button).to.exist;
    });
});
