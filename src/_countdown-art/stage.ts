import { html, TemplateResult } from 'lit';

export type SceneTheme = 'winter' | 'santa' | 'night' | 'glow' | 'led';

/**
 * Layers decorative art behind interactive content. The art layer is hidden
 * from assistive tech and ignores pointer events; the theme class sets the
 * fallback background and readable digit/accent colors for that scene.
 */
export function sceneStage(theme: SceneTheme, art: unknown[], content: unknown): TemplateResult {
    return html`<div class="ca-stage ca-theme-${theme}" data-theme=${theme}>
        <div class="ca-stage-art" aria-hidden="true">${art}</div>
        <div class="ca-stage-content">${content}</div>
    </div>`;
}
