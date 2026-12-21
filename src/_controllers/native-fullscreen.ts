interface WebkitElement {
    webkitRequestFullscreen?: () => Promise<void> | void;
}

interface WebkitDocument {
    webkitFullscreenEnabled?: boolean;
    webkitFullscreenElement?: Element | null;
    webkitExitFullscreen?: () => Promise<void> | void;
}

export const FULLSCREEN_CHANGE_EVENTS = ['fullscreenchange', 'webkitfullscreenchange'];
const FULLSCREEN_ERROR_EVENTS = ['fullscreenerror', 'webkitfullscreenerror'];

export interface NativeFullscreenRequest {
    /** Resolves once fullscreen is granted; rejects when denied or aborted. */
    done: Promise<void>;
    /** Stops waiting and removes the listeners. The browser may still grant the request later. */
    abort(): void;
}

export function nativeFullscreenAvailable(target: HTMLElement): boolean {
    const doc = document as Document & WebkitDocument;
    const el = target as HTMLElement & WebkitElement;
    const enabled = doc.fullscreenEnabled ?? doc.webkitFullscreenEnabled ?? false;
    return enabled && (typeof el.requestFullscreen === 'function' || typeof el.webkitRequestFullscreen === 'function');
}

/** True when `target` (or `host`, as shadow content is retargeted at document level) is fullscreen. */
export function isFullscreenTarget(target: HTMLElement, host: HTMLElement): boolean {
    const root = target.getRootNode() as Document | ShadowRoot;
    const doc = document as Document & WebkitDocument;
    const current = root.fullscreenElement ?? doc.fullscreenElement ?? doc.webkitFullscreenElement ?? null;
    return current !== null && (current === target || current === host);
}

/**
 * Requests fullscreen and settles from whichever comes first: the returned promise, or the
 * change/error events. Legacy prefixed APIs return nothing and report denial only via
 * `webkitfullscreenerror`, so the promise alone can't be trusted.
 */
export function requestNativeFullscreen(target: HTMLElement, isGranted: () => boolean): NativeFullscreenRequest {
    let settle: (error?: unknown) => void = () => undefined;
    const done = new Promise<void>((resolve, reject) => {
        let settled = false;
        const onChange = () => isGranted() && settle();
        // Errors bubble (composed) from the element that was denied; ignore other elements' denials. Some legacy
        // WebKit builds fire at the document with no element, so those are treated as ours.
        const onError = (event: Event) => {
            if (event.target === document || event.target === target || event.composedPath().includes(target)) {
                settle(new Error('Fullscreen request denied.'));
            }
        };

        settle = (error?: unknown) => {
            if (settled) {
                return;
            }

            settled = true;
            FULLSCREEN_CHANGE_EVENTS.forEach(type => document.removeEventListener(type, onChange));
            FULLSCREEN_ERROR_EVENTS.forEach(type => document.removeEventListener(type, onError));
            if (error) {
                reject(error);
            } else {
                resolve();
            }
        };

        FULLSCREEN_CHANGE_EVENTS.forEach(type => document.addEventListener(type, onChange));
        FULLSCREEN_ERROR_EVENTS.forEach(type => document.addEventListener(type, onError));
        try {
            const el = target as HTMLElement & WebkitElement;
            const result = typeof el.requestFullscreen === 'function' ? el.requestFullscreen() : el.webkitRequestFullscreen?.();
            if (result && typeof result.then === 'function') {
                result.then(() => settle(), (error: unknown) => settle(error ?? new Error('Fullscreen request denied.')));
            }
        } catch (error) {
            settle(error);
        }
    });
    return { done, abort: () => settle(new Error('Fullscreen request aborted.')) };
}

export async function exitNativeFullscreen(): Promise<void> {
    const doc = document as Document & WebkitDocument;
    if (typeof doc.exitFullscreen === 'function') {
        await doc.exitFullscreen();
    } else {
        await doc.webkitExitFullscreen?.();
    }
}
