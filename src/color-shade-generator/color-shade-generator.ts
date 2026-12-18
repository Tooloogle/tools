import { html, PropertyValues, TemplateResult } from "lit";
import { customElement, property } from "lit/decorators.js";
import { WebComponentBase } from "../_web-component/WebComponentBase.js";
import colorShadeGeneratorStyles from "./color-shade-generator.css.js";

interface ColorItem {
    hex: string; rgb: string; hsl: string;
    contrastWhite: string; contrastBlack: string;
}

@customElement("color-shade-generator")
export class ColorShadeGenerator extends WebComponentBase {
    static override styles = [WebComponentBase.styles,colorShadeGeneratorStyles];
    @property({ type: String }) baseColor = "#CB931A";
    @property({ type: Array }) tints: ColorItem[] = [];
    @property({ type: Array }) shades: ColorItem[] = [];
    @property({ type: String }) errorMessage = "";
    @property({ type: String }) copiedColor = "";
    @property({ type: String }) colorName = "Lime Green";
    @property({ type: Number }) steps = 4;
    @property({ type: Boolean }) showHex = true;
    private readonly minSteps = 2;
    private readonly maxSteps = 20;
    private copyTimeout?: ReturnType<typeof setTimeout>;

    constructor() {
        super();
        this.generatePalette();
    }

    private hexToRgb(hex: string): number[] | null {
        const value = hex.replace("#", "").trim();
        return /^[0-9a-fA-F]{6}$/.test(value)
            ? [0, 2, 4].map(i => parseInt(value.substring(i, i + 2), 16)) : null;
    }

    private rgbToHex(r: number, g: number, b: number): string {
        return `#${[r, g, b].map(v => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, "0")).join("").toUpperCase()}`;
    }

    private rgbToHsl(r: number, g: number, b: number): string {
        r /= 255; g /= 255; b /= 255;
        const max = Math.max(r, g, b), min = Math.min(r, g, b);
        let h = 0, s = 0;
        const l = (max + min) / 2;
        if (max !== min) {
            const d = max - min;
            s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
            if (max === r) {h = ((g - b) / d + (g < b ? 6 : 0)) / 6;}
            else if (max === g) {h = ((b - r) / d + 2) / 6;}
            else {h = ((r - g) / d + 4) / 6;}
        }

        return `hsl(${Math.round(h * 360)}, ${Math.round(s * 100)}%, ${Math.round(l * 100)}%)`;
    }

    private getLuminance(r: number, g: number, b: number): number {
        const channel = (v: number) => {
            v /= 255;
            return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
        };

        return channel(r) * 0.2126 + channel(g) * 0.7152 + channel(b) * 0.0722;
    }

    private getContrastLabel(ratio: number): string {
        return ratio >= 7 ? "AAA" : ratio >= 4.5 ? "AA" : ratio >= 3 ? "AA Large" : "Fail";
    }

    private mixColors(a: number[], b: number[], amount: number): string {
        return this.rgbToHex(a[0] + (b[0] - a[0]) * amount, a[1] + (b[1] - a[1]) * amount, a[2] + (b[2] - a[2]) * amount);
    }

    private createColorItem(hex: string): ColorItem {
        const rgb = this.hexToRgb(hex)!;
        const lum = this.getLuminance(rgb[0], rgb[1], rgb[2]);
        return {
            hex, rgb: `rgb(${rgb.join(", ")})`,
            hsl: this.rgbToHsl(rgb[0], rgb[1], rgb[2]),
            contrastWhite: this.getContrastLabel(1.05 / (lum + 0.05)),
            contrastBlack: this.getContrastLabel((lum + 0.05) / 0.05)
        };
    }

    private createPaletteColors(rgb: number[], target: number[]): ColorItem[] {
        return Array.from({ length: this.steps }, (_, i) =>
            this.createColorItem(this.mixColors(rgb, target, i === this.steps - 1 ? 1 : i / this.steps)));
    }

    private updateColorName(rgb: number[]): void {
        const hue = parseInt(this.rgbToHsl(rgb[0], rgb[1], rgb[2]).match(/hsl\((\d+)/)?.[1] || "0", 10);
        this.colorName = hue >= 70 && hue <= 160 ? "Tadorna Teal"
            : hue < 30 || hue > 330 ? "Warm Red" : hue < 70 ? "Golden Yellow"
            : hue < 200 ? "Ocean Blue" : hue < 280 ? "Violet" : "Custom Color";
    }

    private generatePalette(): void {
        const rgb = this.hexToRgb(this.baseColor);
        if (!rgb) {
            this.errorMessage = "Please enter a valid 6-digit HEX color.";
            this.tints = []; this.shades = [];
            return;
        }

        this.errorMessage = "";
        this.tints = this.createPaletteColors(rgb, [255, 255, 255]);
        this.shades = this.createPaletteColors(rgb, [0, 0, 0]);
        this.updateColorName(rgb);
    }

    private resetPaletteScroll(): void {
        this.renderRoot.querySelectorAll<HTMLElement>(".palette-scroll").forEach(row => {
            row.scrollLeft = 0;
            if (typeof row.scrollTo === "function") {row.scrollTo({ left: 0, behavior: "instant" });}
        });
    }

    protected override willUpdate(changed: PropertyValues): void {
        super.willUpdate(changed);
        if (changed.has("baseColor") || changed.has("steps")) {this.generatePalette();}
    }
    protected override updated(changed: PropertyValues): void {
        super.updated(changed);
        if (changed.has("baseColor") || changed.has("steps")) {this.resetPaletteScroll();}
    }
    private handleHexChange(event: Event): void {
        const input = (event.target as HTMLInputElement).value.trim().toUpperCase();
        const normalized = input.startsWith("#") ? input : `#${input}`;
        if (this.hexToRgb(normalized)) {
            this.baseColor = normalized;
            this.errorMessage = "";
        } else {this.errorMessage = "Please enter a valid 6-digit HEX color.";}
    }
    private handleColorChange(event: Event): void {
        this.baseColor = (event.target as HTMLInputElement).value.toUpperCase();
    }
    private changeSteps(value: number): void {
        this.steps = Math.max(this.minSteps, Math.min(this.maxSteps, value));
    }
    private incrementSteps(): void { this.changeSteps(this.steps + 1); }
    private decrementSteps(): void { this.changeSteps(this.steps - 1); }
    private toggleHex(): void { this.showHex = !this.showHex; }

    private async copyColor(hex: string): Promise<void> {
        try {
            await navigator.clipboard.writeText(hex);
            this.copiedColor = hex;
            if (this.copyTimeout) {clearTimeout(this.copyTimeout);}

            this.copyTimeout = setTimeout(() => this.copiedColor = "", 1500);
        } catch {
            this.errorMessage = "Unable to copy color.";
        }
    }

    private handleCopyClick(event: Event): void {
        const color = (event.currentTarget as HTMLElement).dataset["color"];
        if (color) {void this.copyColor(color);}
    }

    private async sharePalette(): Promise<void> {
        const text = [this.colorName, `Base Color: ${this.baseColor}`, "Tints:",
            ...this.tints.map(c => c.hex), "Shades:", ...this.shades.map(c => c.hex)].join("\n");
        try {
            if (navigator.share) {await navigator.share({ title: this.colorName, text });}
            else {
                await navigator.clipboard.writeText(text);
                this.errorMessage = "Palette copied to clipboard.";
            }
        } catch (error) {
            if (error instanceof Error && error.name !== "AbortError") {this.errorMessage = "Unable to share palette.";}
        }
    }

    private downloadImage(): void {
        const all = [...this.tints, ...this.shades];
        const canvas = document.createElement("canvas"), ctx = canvas.getContext("2d");
        if (!ctx) {return;}

        const w = 120, h = 90;
        canvas.width = all.length * w; canvas.height = h + 45;
        ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, canvas.width, canvas.height);
        all.forEach((color, i) => {
            const x = i * w;
            ctx.fillStyle = color.hex; ctx.fillRect(x, 0, w, h);
            ctx.fillStyle = "#111"; ctx.font = "12px Arial"; ctx.textAlign = "center";
            ctx.fillText(color.hex.slice(1).toLowerCase(), x + w / 2, h + 25);
        });
        const link = document.createElement("a");
        link.download = "color-palette.png";
        link.href = canvas.toDataURL("image/png");
        link.click();
    }

    private renderCopyIcon(copied: boolean): TemplateResult {
        return copied ? html`<span style="font-size:20px;color:#16a34a;">✓</span>`
            : html`<span style="font-size:20px;color:#333;">▢</span>`;
    }
    private renderHexValue(color: ColorItem): TemplateResult | string {
        if (!this.showHex) {return "";}

        return html`<button type="button" data-color=${color.hex} @click=${this.handleCopyClick}
            style="display:block;width:100%;margin-top:12px;padding:0;border:0;background:transparent;color:#374151;font-family:monospace;font-size:13px;text-align:center;cursor:pointer;">${color.hex.toLowerCase()}</button>`;
    }
    private renderSwatch(color: ColorItem, index: number): TemplateResult {
        const percentage = index === this.steps - 1 ? 100 : Math.round(index / this.steps * 100);
        return html`<div style="width:145px;min-width:145px;flex:0 0 145px;text-align:center;box-sizing:border-box;padding:0 2px;">
            <div style="font-size:14px;font-weight:500;color:#374151;margin-bottom:10px;">${percentage}%</div>
            <button type="button" data-color=${color.hex} @click=${this.handleCopyClick}
                title="Click to copy ${color.hex}" aria-label="Copy ${color.hex}"
                style="display:block;width:100%;height:100px;padding:0;border:0;border-radius:4px;cursor:pointer;background:${color.hex};position:relative;box-sizing:border-box;">
                <span style="position:absolute;top:50%;left:50%;transform:translate(-50%,-50%);display:flex;align-items:center;justify-content:center;width:38px;height:38px;border-radius:8px;background:rgba(255,255,255,.92);box-shadow:0 2px 6px rgba(0,0,0,.15);">${this.renderCopyIcon(this.copiedColor === color.hex)}</span>
            </button>${this.renderHexValue(color)}
        </div>`;
    }
    private renderSwatches(colors: ColorItem[]): TemplateResult[] {
        return colors.map((color, i) => this.renderSwatch(color, i));
    }
    private renderPaletteRow(colors: ColorItem[]): TemplateResult {
        return html`<div class="palette-scroll" style="width:100%;overflow-x:auto;overflow-y:hidden;padding-bottom:12px;box-sizing:border-box;scrollbar-width:thin;scrollbar-color:#999 #eee;overscroll-behavior-x:contain;">
            <div style="display:flex;align-items:flex-start;width:max-content;min-width:100%;gap:0;">${this.renderSwatches(colors)}</div>
        </div>`;
    }
    private resetPalette(): void {
        this.baseColor = "#CB931A";
        this.steps = 4;
        this.errorMessage = "";
        const input = this.renderRoot.querySelector<HTMLInputElement>('input[type="text"]');
        if (input) {
            input.value = this.baseColor;
        }
    }
    private renderColorInputs(valid: boolean): TemplateResult {
        return html`<div style="display:flex;align-items:center;gap:10px;">
            <input type="text" aria-label="Base color HEX value"  maxlength="7" .value=${this.baseColor} placeholder="#CB931A" @change=${this.handleHexChange}
                style="width:auto;height:38px;padding:0 10px;border:2px solid #CB1A23;border-radius:10px;font-family:monospace;font-size:14px;text-transform:uppercase;box-sizing:border-box;">
            <input id="paletteColorPicker" aria-label="Choose base color"  type="color" .value=${valid ? this.baseColor : "#CB931A"} @input=${this.handleColorChange}
                style="display:flex;width:40px;height:40px;cursor:pointer;">
        </div>`;
    }

    private renderStepControls(): TemplateResult {
        const buttonStyle = "w-9 h-9 border-0 rounded-md bg-gray-100 dark:bg-gray-800 text-gray-900 dark:text-gray-100 text-xl cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed";
        return html`<div class="flex items-center gap-2">
            <span class="text-xl font-bold text-gray-900 dark:text-gray-100">Number of steps</span>
            <button type="button" @click=${this.decrementSteps} ?disabled=${this.steps <= this.minSteps} class=${buttonStyle}>−</button>
            <span class="min-w-/[25px] text-center text-sm font-semibold text-gray-900 dark:text-gray-100">${this.steps}</span>
            <button type="button" @click=${this.incrementSteps} ?disabled=${this.steps >= this.maxSteps} class=${buttonStyle}>+</button>
        </div>`;
    }
    private renderActionButtons(): TemplateResult {
        const style = "padding:9px 12px;border:1px solid #e5e7eb;border-radius:5px;background:#f9fafb;font-size:13px;cursor:pointer;";
        return html`<div style="display:flex;flex-wrap:wrap;align-items:center;gap:8px;">
            <button type="button" @click=${this.toggleHex} style=${style}>${this.showHex ? "Hide HEX" : "Show HEX"}</button>
            <button type="button" @click=${this.sharePalette} style=${style}>Share</button>
            <button type="button" @click=${this.downloadImage} style=${style}>PNG</button>
            <button type="button" @click=${this.resetPalette} style=${style}>Reset</button>
        </div>`;
    }
    private renderControls(valid: boolean): TemplateResult {
        return html`<div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:18px;margin-bottom:40px;">
            ${this.renderColorInputs(valid)} ${this.renderStepControls()} ${this.renderActionButtons()}
        </div>`;
    }
    private renderPaletteSections(): TemplateResult {
        return html`<section class="mb-11">
            <h2 class="mb-/[18px] text-xl font-semibold text-gray-900 dark:text-gray-100">Tints</h2>
            ${this.renderPaletteRow(this.tints)}
        </section>
        <section>
            <h2 class="mb-/[18px] text-xl font-semibold text-gray-900 dark:text-gray-100">Shades</h2>
            ${this.renderPaletteRow(this.shades)}
        </section>`;
    }
    private renderError(): TemplateResult | string {
        return this.errorMessage ? html`<div style="margin-bottom:20px;padding:12px;border:1px solid #fecaca;border-radius:5px;background:#fef2f2;color:#dc2626;font-size:14px;">${this.errorMessage}</div>` : "";
    }

    override render(): TemplateResult {
        const valid = Boolean(this.hexToRgb(this.baseColor));
        return html`<div class="w-full min-h-screen bg-white dark:bg-gray-950 text-gray-900 dark:text-gray-100 font-sans box-border">
            <div class="w-full max-w-\[1400px] mx-auto p-6 box-border">
                ${this.renderControls(valid)}
                ${this.renderError()}
                ${valid ? this.renderPaletteSections() : html`<div class="p-5 border border-red-200 dark:border-red-800 rounded-lg bg-red-50 dark:bg-red-950 text-red-600 dark:text-red-300 text-center">Please enter a valid 6-digit HEX color.</div>`}
            </div>
        </div>`;
    }
}

declare global {
    interface HTMLElementTagNameMap {
        "color-shade-generator": ColorShadeGenerator;
    }
}
