import { ColorBlindnessSimulator } from "./color-blindness-simulator.js";

describe("ColorBlindnessSimulator", () => {
    let element: ColorBlindnessSimulator;

    beforeEach(async () => {
        // Mock browser object URL methods for JSDOM
        URL.createObjectURL = () => "blob:test-image";
        URL.revokeObjectURL = () => undefined;

        element = document.createElement(
            "color-blindness-simulator",
        ) as ColorBlindnessSimulator;

        document.body.appendChild(element);
        await element.updateComplete;
    });

    afterEach(() => {
        if (element?.isConnected) {
            element.remove();
        }
    });

    it("should create the component", () => {
        expect(element).toBeDefined();
        expect(element).toBeInstanceOf(ColorBlindnessSimulator);
    });

    it("should select normal vision by default", () => {
        expect(element.selectedMode).toBe("normal");
    });

    it("should display the image upload input", () => {
        const input = element.renderRoot.querySelector('input[type="file"]');
        expect(input).not.toBeNull();
    });

    it("should display the upload label", () => {
        expect(element.renderRoot.textContent).toContain("Upload your image");
    });

    it("should hide image controls before uploading", () => {
        expect(element.renderRoot.querySelector("select")).toBeNull();
        expect(element.renderRoot.querySelector("canvas")).toBeNull();
    });

    it("should display all seven vision options", async () => {
        element.originalImage = new Image();
        await element.updateComplete;

        const options = element.renderRoot.querySelectorAll("select option");
        expect(options).toHaveLength(7);
    });

    it("should display vision mode options", async () => {
        element.originalImage = new Image();
        await element.updateComplete;

        const text = element.renderRoot.textContent ?? "";

        expect(text).toContain("Protanopia");
        expect(text).toContain("Deuteranopia");
        expect(text).toContain("Tritanopia");
    });

    it("should reset the selected mode to normal", async () => {
        element.selectedMode = "protanopia";

        await element.resetImage();
        await element.updateComplete;

        expect(element.selectedMode).toBe("normal");
    });

    it("should clear the uploaded image", async () => {
        element.originalImageUrl = "blob:test-image";
        element.originalImage = new Image();
        element.selectedMode = "deuteranopia";

        element.clearImage();
        await element.updateComplete;

        expect(element.originalImageUrl).toBe("");
        expect(element.originalImage).toBeNull();
        expect(element.selectedMode).toBe("normal");
    });

    it("should clamp RGB values between 0 and 255", () => {
        const clamp = (element as any).clampColor;

        expect(clamp.call(element, -20)).toBe(0);
        expect(clamp.call(element, 128)).toBe(128);
        expect(clamp.call(element, 300)).toBe(255);
    });

    it("should return a 3x3 protanopia matrix", () => {
        const getMatrix = (element as any).getTransformationMatrix;
        const matrix = getMatrix.call(element, "protanopia");

        expect(matrix).toHaveLength(3);

        matrix.forEach((row: number[]) => {
            expect(row).toHaveLength(3);
        });
    });

    it("should return a 3x3 deuteranopia matrix", () => {
        const getMatrix = (element as any).getTransformationMatrix;
        const matrix = getMatrix.call(element, "deuteranopia");

        expect(matrix).toHaveLength(3);

        matrix.forEach((row: number[]) => {
            expect(row).toHaveLength(3);
        });
    });

    it("should return a 3x3 tritanopia matrix", () => {
        const getMatrix = (element as any).getTransformationMatrix;
        const matrix = getMatrix.call(element, "tritanopia");

        expect(matrix).toHaveLength(3);

        matrix.forEach((row: number[]) => {
            expect(row).toHaveLength(3);
        });
    });

    it("should render the Reset button", async () => {
        element.originalImage = new Image();
        await element.updateComplete;

        expect(element.renderRoot.textContent).toContain("Reset");
    });

    it("should render the Download button", async () => {
        element.originalImage = new Image();
        await element.updateComplete;

        expect(element.renderRoot.textContent).toContain("Download");
    });

    it("should render the Clear button", async () => {
        element.originalImage = new Image();
        await element.updateComplete;

        expect(element.renderRoot.textContent).toContain("Clear");
    });

    it("should convert sRGB values to linear RGB", () => {
        expect((element as any).srgbToLinear(0)).toBe(0);
        expect((element as any).srgbToLinear(255)).toBe(1);
    });

    it("should convert linear RGB values to sRGB", () => {
        expect((element as any).linearToSrgb(0)).toBeCloseTo(0);
        expect((element as any).linearToSrgb(1)).toBeCloseTo(1);
    });

    it("should transform pure red correctly in protanopia mode", () => {
        const pixels = new Uint8ClampedArray([255, 0, 0, 255]);
        const matrix = (element as any).getTransformationMatrix("protanopia");

        (element as any).transformPixels(pixels, matrix);

        expect(pixels[0]).toBeCloseTo(109, 0);
        expect(pixels[1]).toBeCloseTo(95, 0);
        expect(pixels[2]).toBe(0);
        expect(pixels[3]).toBe(255);
    });

    it("should preserve alpha values during color transformation", () => {
        const pixels = new Uint8ClampedArray([
            255, 0, 0, 128,
            0, 255, 0, 64,
        ]);

        const matrix = (element as any).getTransformationMatrix("protanopia");

        (element as any).transformPixels(pixels, matrix);

        expect(pixels[3]).toBe(128);
        expect(pixels[7]).toBe(64);
    });
});
