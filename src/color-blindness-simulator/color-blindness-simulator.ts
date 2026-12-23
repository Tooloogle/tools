import { html, type TemplateResult } from 'lit';
import { WebComponentBase } from '../_web-component/WebComponentBase.js';
import { customElement, property } from 'lit/decorators.js';
import { repeat } from 'lit/directives/repeat.js';

type VisionType = 'normal' | 'protanopia' | 'protanomaly' | 'deuteranopia' | 'deuteranomaly' | 'tritanopia' | 'tritanomaly';
interface VisionOption { value: VisionType; label: string; description: string; }

@customElement('color-blindness-simulator')
export class ColorBlindnessSimulator extends WebComponentBase {
  static override styles = [WebComponentBase.styles];
  @property({ type: String }) selectedMode: VisionType = 'normal';
  @property({ type: String }) originalImageUrl = '';
  @property({ type: String }) errorMessage = '';
  @property({ attribute: false }) originalImage: HTMLImageElement | null = null;
  @property({ type: Boolean }) isProcessing = false;
  private uploadGeneration = 0;
  private readonly matrices: Record<string, number[][]> = {
    protanopia: [[0.152286, 1.052583, -0.204868], [0.114503, 0.786281, 0.099216], [-0.003882, -0.048116, 1.051998]],
    deuteranopia: [[0.367322, 0.860646, -0.227968], [0.280085, 0.672501, 0.047413], [-0.011820, 0.042940, 0.968881]],
    tritanopia: [[1.255528, -0.076749, -0.178779], [-0.078411, 0.930809, 0.147602], [0.004733, 0.691367, 0.303900]]
  };
  private readonly visionOptions: VisionOption[] = [
    { value: 'normal', label: 'Normal Vision', description: 'Original color vision' },
    { value: 'protanopia', label: 'Protanopia', description: 'Red color deficiency' },
    { value: 'protanomaly', label: 'Protanomaly', description: 'Reduced red sensitivity' },
    { value: 'deuteranopia', label: 'Deuteranopia', description: 'Green color deficiency' },
    { value: 'deuteranomaly', label: 'Deuteranomaly', description: 'Reduced green sensitivity' },
    { value: 'tritanopia', label: 'Tritanopia', description: 'Blue-yellow color deficiency' },
    { value: 'tritanomaly', label: 'Tritanomaly', description: 'Reduced blue sensitivity' }
  ];
  private readonly severity: Record<string, number> = { protanomaly: 0.6, deuteranomaly: 0.6, tritanomaly: 0.6 };
  private pendingUploadUrls = new Set<string>();

  private revokePendingUploads(): void {
    this.pendingUploadUrls.forEach(url => URL.revokeObjectURL(url));
    this.pendingUploadUrls.clear();
  }
  private revokePendingUpload(url: string): void {
    if (this.pendingUploadUrls.delete(url)) {URL.revokeObjectURL(url);}
  }
  async handleImageUpload(event: Event): Promise<void> {
    const input = event.currentTarget as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    this.errorMessage = '';
    if (!file) {return;}

    const generation = ++this.uploadGeneration;
    this.revokePendingUploads();
    if (!file.type.startsWith('image/')) {
      this.isProcessing = false;
      this.errorMessage = 'Please select a valid image file.';
      return;
    }

    const imageUrl = URL.createObjectURL(file);
    this.pendingUploadUrls.add(imageUrl);
    const image = new Image();
    this.isProcessing = true;
    try {
      image.src = imageUrl;
      await image.decode();
      if (generation !== this.uploadGeneration) {
        this.revokePendingUpload(imageUrl);
        return;
      }

      this.pendingUploadUrls.delete(imageUrl);
      this.releasePreviousImage();
      this.originalImage = image;
      this.originalImageUrl = imageUrl;
      this.selectedMode = 'normal';
      await this.updateComplete;
      if (generation !== this.uploadGeneration) {return;}

      this.simulateColorBlindness();
    } catch {
      this.revokePendingUpload(imageUrl);
      if (generation !== this.uploadGeneration) {return;}

      this.errorMessage = 'Unable to load the selected image.';
    } finally {
      if (generation === this.uploadGeneration) {this.isProcessing = false;}
    }
  }
  override disconnectedCallback(): void { 
    this.uploadGeneration++;     // Invalidate any upload that is still being processed. 
    this.revokePendingUploads();    // Release URLs belonging to pending uploads.
    this.isProcessing = false;      // Stop the processing indicator   
    this.releasePreviousImage();      // Release the currently active image.
    this.originalImageUrl = '';      // Clear references to the released image.
    this.originalImage = null;
    super.disconnectedCallback();
  }
  private releasePreviousImage(): void {
    if (this.originalImageUrl) {URL.revokeObjectURL(this.originalImageUrl);}
  }
  async handleModeChange(event: Event): Promise<void> {
    this.selectedMode = (event.currentTarget as HTMLSelectElement).value as VisionType;
    if (!this.originalImage) {return;}

    await this.updateComplete;
    this.simulateColorBlindness();
  }
  simulateColorBlindness(): void {
    if (!this.originalImage) {return;}

    const canvas = this.getCanvas();
    if (!canvas) {return;}

    const context = canvas.getContext('2d', { willReadFrequently: true });
    if (!context) {
      this.errorMessage = 'Unable to process this image.';
      return;
    }

    this.isProcessing = true;
    try {
      this.drawOriginalImage(canvas, context);
      if (this.selectedMode !== 'normal') {this.applyColorTransformation(canvas, context);}
    } catch {
      this.errorMessage = 'Image processing failed. Try another image.';
    } finally {
      this.isProcessing = false;
    }
  }
  private getCanvas(): HTMLCanvasElement | null {
    return this.renderRoot.querySelector<HTMLCanvasElement>('#simulatedCanvas');
  }

  private drawOriginalImage(canvas: HTMLCanvasElement, context: CanvasRenderingContext2D): void {
    if (!this.originalImage) {return;}

    canvas.width = this.originalImage.naturalWidth;
    canvas.height = this.originalImage.naturalHeight;
    context.drawImage(this.originalImage, 0, 0);
  }
  private applyColorTransformation(canvas: HTMLCanvasElement, context: CanvasRenderingContext2D): void {
    const imageData = context.getImageData(0, 0, canvas.width, canvas.height);
    const matrix = this.getTransformationMatrix(this.selectedMode);
    this.transformPixels(imageData.data, matrix);
    context.putImageData(imageData, 0, 0);
  }
  private transformPixels(pixels: Uint8ClampedArray, matrix: number[][]): void {
    for (let i = 0; i < pixels.length; i += 4) {
      const red = this.srgbToLinear(pixels[i]);
      const green = this.srgbToLinear(pixels[i + 1]);
      const blue = this.srgbToLinear(pixels[i + 2]);
      const transformedRed = matrix[0][0] * red + matrix[0][1] * green + matrix[0][2] * blue;
      const transformedGreen = matrix[1][0] * red + matrix[1][1] * green + matrix[1][2] * blue;
      const transformedBlue = matrix[2][0] * red + matrix[2][1] * green + matrix[2][2] * blue;
      pixels[i] = Math.round(this.linearToSrgb(transformedRed) * 255);
      pixels[i + 1] = Math.round(this.linearToSrgb(transformedGreen) * 255);
      pixels[i + 2] = Math.round(this.linearToSrgb(transformedBlue) * 255);
    }
  }
  private srgbToLinear(value: number): number {
    const normalized = value / 255;
    return normalized <= 0.04045 ? normalized / 12.92 : Math.pow((normalized + 0.055) / 1.055, 2.4);
  }
  public clampColor(value: number): number {
    return Math.min(255, Math.max(0, value));
  }
  private linearToSrgb(value: number): number {
    const clamped = Math.min(1, Math.max(0, value));
    return clamped <= 0.0031308 ? clamped * 12.92 : 1.055 * Math.pow(clamped, 1 / 2.4) - 0.055;
  }
  private getTransformationMatrix(mode: VisionType): number[][] {
    const baseMatrix = this.getBaseMatrix(mode);
    const severity = this.severity[mode] ?? 1;
    const identity = this.getIdentityMatrix();
    return baseMatrix.map((row, r) => row.map((value, c) => identity[r][c] * (1 - severity) + value * severity));
  }
  private getBaseMatrix(mode: VisionType): number[][] {
    if (mode === 'protanopia' || mode === 'protanomaly') {return this.matrices.protanopia;}

    if (mode === 'deuteranopia' || mode === 'deuteranomaly') {return this.matrices.deuteranopia;}

    return this.matrices.tritanopia;
  }
  private getIdentityMatrix(): number[][] {
    return [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
  }
  async resetImage(): Promise<void> {
    this.selectedMode = 'normal';
    this.errorMessage = '';
    if (!this.originalImage) {return;}

    await this.updateComplete;
    this.simulateColorBlindness();
  }
  clearImage(): void {
    this.uploadGeneration++;
    this.revokePendingUploads();
    this.releasePreviousImage();
    this.originalImageUrl = '';
    this.originalImage = null;
    this.selectedMode = 'normal';
    this.isProcessing = false;
    this.errorMessage = '';
  }
  downloadImage(): void {
    const canvas = this.getCanvas();
    if (!canvas || !this.originalImage) {
      this.errorMessage = 'Please upload an image first.';
      return;
    }

    try {
      const link = document.createElement('a');
      link.download = `color-blindness-${this.selectedMode}.png`;
      link.href = canvas.toDataURL('image/png');
      link.click();
    } catch {
      this.errorMessage = 'Unable to download the image.';
    }
  }
  private renderUploadSection(): TemplateResult {
    return html`
      <div style="min-height: 40px; display: flex; flex-direction: column; justify-content: center; align-items: center; background: #f3f4f6; border: 2px dashed #3b82f6; border-radius: 10px; padding: 10px; text-align: center; box-sizing: border-box;">
        <label style="cursor: pointer; display: flex; justify-content: center; align-items: center; width: 100%; min-height: 70px;">
          <span style="font-size: 20px; font-weight: 500; color: #2563eb;">Upload your image</span>
          <input type="file" accept="image/*" @change=${this.handleImageUpload} style="display: none;"/></label>
      </div>`;
  }

  private renderVisionOptions(): ReturnType<typeof repeat> {
  return repeat(this.visionOptions, option => option.value, option => html`
    <option value=${option.value}>${option.label} — ${option.description}</option>`);
}

  private renderModeSelector(): TemplateResult {
    return html`
      <div style="display: flex; justify-content: center; align-items: center; margin-top: 20px; margin-bottom: 16px;">
        <select aria-label="Vision mode" .value=${this.selectedMode} @change=${this.handleModeChange}
          style="padding: 10px 7px; border-radius: 8px; border: 2px solid #ccc; min-width: 280px; max-width: 100%; background: white;">
          ${this.renderVisionOptions()}
        </select>
      </div>`;
  }

  private renderActionButtons(): TemplateResult {
    return html`
      <div style="display: flex; justify-content: center; align-items: center; flex-wrap: wrap; gap: 10px; margin-bottom: 18px;">
        <button @click=${this.resetImage} ?disabled=${this.selectedMode === 'normal'}
          style="padding: 9px 18px; border-radius: 20px; border: 1px solid #d1d5db; background: white; cursor: pointer;">Reset</button>
        <button @click=${this.downloadImage}
          style="padding: 9px 18px; border-radius: 20px; border: none; background: #4f46e5; color: white; cursor: pointer;">Download</button>
        <button @click=${this.clearImage}
          style="padding: 9px 18px; border-radius: 20px; border: none; background: #fee2e2; color: #b91c1c; cursor: pointer;">Clear</button>
      </div>`;
  }

  private renderImagePreview(): TemplateResult {
    return html`
      <div style="display: flex; justify-content: center; align-items: center; min-height: 300px; background: #f3f4f6; border-radius: 10px; width: 100%; box-sizing: border-box;">
        <canvas id="simulatedCanvas" style="display: block; max-width: 100%; max-height: 70vh; width: auto; height: auto; object-fit: contain; border-radius: 8px;"></canvas>
      </div>`;
  }
  private renderErrorMessage(): TemplateResult {
    return html`
      <div style="color: #b91c1c; background: #fef2f2; padding: 12px; border-radius: 8px; margin-top: 12px;"> ${this.errorMessage}</div>`;
  }
  private renderProcessingMessage(): TemplateResult {
    return html`
      <div style="text-align: center; color: #4f46e5; margin-top: 10px;">Processing image...</div>`;
  }

  override render(): TemplateResult {
    return html`
      <div>
        ${this.renderUploadSection()}
        ${this.originalImage ? html`
          ${this.renderModeSelector()}
          ${this.renderActionButtons()}
          ${this.renderImagePreview()}` : ''}
        ${this.errorMessage ? this.renderErrorMessage() : ''}
        ${this.isProcessing ? this.renderProcessingMessage() : ''}
      </div>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'color-blindness-simulator': ColorBlindnessSimulator;
  }
}
