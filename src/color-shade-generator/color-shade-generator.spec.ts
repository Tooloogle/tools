import { jest } from '@jest/globals';
import { ColorShadeGenerator } from './color-shade-generator.js';

describe('ColorShadeGenerator', () => {
  let element: ColorShadeGenerator;

  beforeEach(async () => {
    element = document.createElement(
      'color-shade-generator'
    ) as ColorShadeGenerator;

    document.body.appendChild(element);
    await element.updateComplete;
  });

  afterEach(() => {
    if (element?.isConnected) {
      element.remove();
    }

    jest.restoreAllMocks();
  });

  it('should create the component', () => {
    expect(element).toBeDefined();
    expect(element).toBeInstanceOf(ColorShadeGenerator);
  });

  it('should render Tints and Shades headings', () => {
    const shadowRoot = element.shadowRoot;

    expect(shadowRoot).not.toBeNull();

    const headings = shadowRoot?.querySelectorAll('h2');

    expect(headings).toHaveLength(2);
    expect(headings?.[0].textContent).toContain('Tints');
    expect(headings?.[1].textContent).toContain('Shades');
  });

  it('should render the default base color', () => {
    expect(element.baseColor).toBe('#CB931A');
  });

  it('should generate the correct number of tints and shades', () => {
    expect(element.tints).toHaveLength(4);
    expect(element.shades).toHaveLength(4);
  });

  it('should generate the correct tint colors', () => {
    const expectedTints = [
      '#CB931A',
      '#D8AE53',
      '#E5C98D',
      '#FFFFFF',
    ];

    const actualTints = element.tints.map(
      (color) => color.hex
    );

    expect(actualTints).toEqual(expectedTints);
  });

  it('should generate the correct shade colors', () => {
    const expectedShades = [
      '#CB931A',
      '#986E14',
      '#664A0D',
      '#000000',
    ];

    const actualShades = element.shades.map(
      (color) => color.hex
    );

    expect(actualShades).toEqual(expectedShades);
  });

  it('should render the tint and shade swatches', () => {
    const shadowRoot = element.shadowRoot;

    const swatches = shadowRoot?.querySelectorAll(
      'button[title^="Click to copy"]'
    );

    expect(swatches).toHaveLength(8);
  });

  it('should include the base color in both palettes', () => {
    expect(element.tints[0].hex).toBe('#CB931A');
    expect(element.shades[0].hex).toBe('#CB931A');
  });

  it('should generate white as the final tint', () => {
    expect(element.tints[3].hex).toBe('#FFFFFF');
  });

  it('should generate black as the final shade', () => {
    expect(element.shades[3].hex).toBe('#000000');
  });

  it('should update palettes when the base color changes', async () => {
    element.baseColor = '#FF0000';

    await element.updateComplete;

    expect(element.tints[0].hex).toBe('#FF0000');
    expect(element.shades[0].hex).toBe('#FF0000');

    expect(element.tints[3].hex).toBe('#FFFFFF');
    expect(element.shades[3].hex).toBe('#000000');
  });

  it('should display an error for an invalid HEX color', async () => {
    element.baseColor = 'INVALID';

    await element.updateComplete;

    expect(element.errorMessage).toBe(
      'Please enter a valid 6-digit HEX color.'
    );

    expect(element.tints).toHaveLength(0);
    expect(element.shades).toHaveLength(0);
  });

  it('should reset palette scroll positions', () => {
    const rows = element.shadowRoot?.querySelectorAll<HTMLElement>(
      '.palette-scroll'
    );

    rows?.forEach((row) => {
      row.scrollLeft = 100;
    });

    (element as any).resetPaletteScroll();

    rows?.forEach((row) => {
      expect(row.scrollLeft).toBe(0);
    });
  });
});
