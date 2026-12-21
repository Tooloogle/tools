import { html, svg, TemplateResult } from 'lit';

const ENTER_ICON = svg`<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"></path>`;
const EXIT_ICON = svg`<path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5"></path>`;

export interface VariantSwitcherOptions<T extends string> {
    /** Radio group name; unique per tool. */
    name: string;
    variants: readonly T[];
    labels: Record<T, string>;
    current: T;
    onChange: (event: Event) => void;
    /** Takes the switcher out of focus order and the accessibility tree (e.g. while fullscreen hides it). */
    inert?: boolean;
}

/** Native radio group styled as pills, so arrow keys and screen readers work out of the box. */
export function variantSwitcher<T extends string>(options: VariantSwitcherOptions<T>): TemplateResult {
    const { name, variants, labels, current, onChange } = options;
    const pills = variants.map(value => html`
        <label class="ca-pill">
            <input class="ca-pill-input" type="radio" name=${name} value=${value}
                .checked=${value === current} @change=${onChange} />
            <span>${labels[value]}</span>
        </label>`);
    return html`<fieldset class="ca-switcher" ?inert=${options.inert ?? false}>
        <legend class="ca-sr-only">Countdown style</legend>
        ${pills}
    </fieldset>`;
}

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), '
    + 'textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * Keeps Tab / Shift+Tab cycling inside `container`. Use as a keydown handler while the
 * countdown is fullscreen: the overlay fallback covers the page but doesn't stop focus
 * from reaching what it hides.
 */
export function containFocus(event: KeyboardEvent, container: Element): void {
    if (event.key !== 'Tab') {
        return;
    }

    const items = [...container.querySelectorAll<HTMLElement>(FOCUSABLE)];
    const active = (container.getRootNode() as Document | ShadowRoot).activeElement as HTMLElement | null;
    const index = active ? items.indexOf(active) : -1;
    const atEdge = event.shiftKey ? index <= 0 : index === -1 || index === items.length - 1;
    if (!atEdge) {
        return;
    }

    event.preventDefault();
    items[event.shiftKey ? items.length - 1 : 0]?.focus();
}

/** 44px toggle whose accessible name tracks the fullscreen state. */
export function fullscreenButton(active: boolean, onClick: () => void): TemplateResult {
    return html`<button type="button" class="ca-fs-button" @click=${onClick}
        aria-label=${active ? 'Exit fullscreen' : 'Show countdown fullscreen'}
        title=${active ? 'Exit fullscreen (Esc)' : 'Fullscreen'}>
        <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="none" stroke="currentColor"
            stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${active ? EXIT_ICON : ENTER_ICON}</svg>
    </button>`;
}
