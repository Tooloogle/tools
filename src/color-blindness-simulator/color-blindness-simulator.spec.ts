import { LitElement } from 'lit';
import { ColorBlindnessSimulator } from './color-blindness-simulator.js';

describe('ColorBlindnessSimulator', () => {

  let element: ColorBlindnessSimulator;

  beforeEach(async () => {
    element = await fixture<ColorBlindnessSimulator>(
      html`<color-blindness-simulator></color-blindness-simulator>`
    );
  });

  it('should create the component', () => {
    expect(element).to.exist;
  });

  it('should have normal vision selected by default', () => {
    expect(element.selectedMode).to.equal('normal');
  });

  it('should display the component heading', () => {
    const heading = element.renderRoot.querySelector('h1');

    expect(heading?.textContent).to.contain(
      'Color Blindness Simulator'
    );
  });

  it('should display the image upload input', () => {
    const input = element.renderRoot.querySelector(
      'input[type="file"]'
    );

    expect(input).to.exist;
  });

  it('should display all seven vision options', () => {
    const options = element.renderRoot.querySelectorAll(
      '#visionType option'
    );

    expect(options.length).to.equal(7);
  });

  it('should display the empty state initially', () => {
    const emptyState = element.renderRoot.querySelector(
      '.empty-state'
    );

    expect(emptyState).to.exist;
  });

  it('should reset the selected mode to normal', async () => {
    element.selectedMode = 'protanopia';

    await element.resetImage();

    expect(element.selectedMode).to.equal('normal');
  });

  it('should clear the uploaded image', () => {
    element.originalImageUrl = 'blob:test-image';
    element.selectedMode = 'deuteranopia';

    element.clearImage();

    expect(element.originalImageUrl).to.equal('');
    expect(element.originalImage).to.equal(null);
    expect(element.selectedMode).to.equal('normal');
  });

  it('should clamp RGB values between 0 and 255', () => {
    const clamp = (element as any).clampColor;

    expect(clamp.call(element, -20)).to.equal(0);
    expect(clamp.call(element, 300)).to.equal(255);
    expect(clamp.call(element, 120)).to.equal(120);
  });

  it('should return a transformation matrix for protanopia', () => {
    const getMatrix = (element as any).getTransformationMatrix;

    const matrix = getMatrix.call(element, 'protanopia');

    expect(matrix).to.have.length(3);
    expect(matrix[0]).to.have.length(3);
  });

  it('should return a transformation matrix for deuteranopia', () => {
    const getMatrix = (element as any).getTransformationMatrix;

    const matrix = getMatrix.call(element, 'deuteranopia');

    expect(matrix).to.have.length(3);
    expect(matrix[1]).to.have.length(3);
  });

  it('should return a transformation matrix for tritanopia', () => {
    const getMatrix = (element as any).getTransformationMatrix;

    const matrix = getMatrix.call(element, 'tritanopia');

    expect(matrix).to.have.length(3);
    expect(matrix[2]).to.have.length(3);
  });

  it('should display the supported vision types section', () => {
    const section = element.renderRoot.querySelector(
      '.types-section'
    );

    expect(section).to.exist;
  });

});
