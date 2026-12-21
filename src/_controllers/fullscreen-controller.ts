import { ReactiveController, ReactiveControllerHost } from 'lit';
import { isBrowser } from '../_utils/DomUtils.js';

export type FullscreenMode = 'native' | 'overlay';

/** Reflected on the host while fullscreen, e.g. `:host([data-fullscreen])`. Value is the mode. */
export const FULLSCREEN_ATTRIBUTE = 'data-fullscreen';

export interface FullscreenControllerOptions {
    /** Element to show fullscreen; defaults to the host. May live in the host's shadow root. */
    target?: () => HTMLElement | null | undefined;
    /** Best-effort Screen Wake Lock while fullscreen. Default false. */
    wakeLock?: boolean;
    onChange?: (mode: FullscreenMode | null) => void;
}

interface WebkitElement {
    webkitRequestFullscreen?: () => Promise<void> | void;
}

interface WebkitDocument {
    webkitFullscreenEnabled?: boolean;
    webkitFullscreenElement?: Element | null;
    webkitExitFullscreen?: () => Promise<void> | void;
}

interface WakeLockSentinelLike {
    release(): Promise<void>;
}

interface WakeLockNavigator {
    wakeLock?: { request(type: 'screen'): Promise<WakeLockSentinelLike> };
}

const OVERLAY_STYLES: Record<string, string> = {
    position: 'fixed',
    inset: '0',
    'z-index': '2147483647',
    width: 'auto',
    height: 'auto',
    'max-width': 'none',
    'max-height': 'none',
    margin: '0',
    overflow: 'auto',
    'box-sizing': 'border-box',
};

const CHANGE_EVENTS = ['fullscreenchange', 'webkitfullscreenchange'];

/**
 * Fullscreen for a host (or an element in its shadow root). Uses the Fullscreen API
 * where available and falls back to a fixed full-viewport overlay (e.g. iPhone Safari).
 * Esc exits the overlay; the browser handles Esc for native fullscreen. Exits on disconnect.
 */
export class FullscreenController implements ReactiveController {
    mode: FullscreenMode | null = null;

    private pending = false;
    private savedStyle = '';
    private savedRootOverflow = '';
    private overlayTarget: HTMLElement | null = null;
    private wakeLockSentinel: WakeLockSentinelLike | null = null;

    constructor(private readonly host: ReactiveControllerHost & HTMLElement, private readonly options: FullscreenControllerOptions = {}) {
        host.addController(this);
    }

    get active(): boolean {
        return this.mode !== null;
    }

    get nativeSupported(): boolean {
        if (!isBrowser()) {
            return false;
        }

        const doc = document as Document & WebkitDocument;
        const enabled = doc.fullscreenEnabled ?? doc.webkitFullscreenEnabled ?? false;
        const el = this.getTarget() as HTMLElement & WebkitElement;
        return enabled && (typeof el.requestFullscreen === 'function' || typeof el.webkitRequestFullscreen === 'function');
    }

    hostConnected(): void {
        if (isBrowser()) {
            CHANGE_EVENTS.forEach(type => document.addEventListener(type, this.onFullscreenChange));
            document.addEventListener('visibilitychange', this.onVisibilityChange);
        }
    }

    hostDisconnected(): void {
        if (!isBrowser()) {
            return;
        }

        CHANGE_EVENTS.forEach(type => document.removeEventListener(type, this.onFullscreenChange));
        document.removeEventListener('visibilitychange', this.onVisibilityChange);
        if (this.mode === 'native' && this.isNativeFullscreen()) {
            this.exitNative().catch(() => undefined);
        }

        this.exitOverlay();
        this.setMode(null);
    }

    async enter(): Promise<void> {
        if (!isBrowser() || this.mode || this.pending) {
            return;
        }

        const target = this.getTarget();
        if (this.nativeSupported) {
            this.pending = true;
            try {
                await this.requestNative(target);
                this.setMode('native');
                return;
            } catch {
                // Fall through to the overlay (e.g. not allowed without a user gesture).
            } finally {
                this.pending = false;
            }
        }

        this.enterOverlay(target);
    }

    async exit(): Promise<void> {
        if (this.mode === 'overlay') {
            this.exitOverlay();
        } else if (this.mode === 'native' && this.isNativeFullscreen()) {
            await this.exitNative().catch(() => undefined);
        }

        this.setMode(null);
    }

    toggle(): Promise<void> {
        return this.active ? this.exit() : this.enter();
    }

    private getTarget(): HTMLElement {
        return this.options.target?.() ?? this.host;
    }

    private async requestNative(target: HTMLElement & WebkitElement): Promise<void> {
        if (typeof target.requestFullscreen === 'function') {
            await target.requestFullscreen();
        } else {
            await target.webkitRequestFullscreen?.();
        }
    }

    private async exitNative(): Promise<void> {
        const doc = document as Document & WebkitDocument;
        if (typeof doc.exitFullscreen === 'function') {
            await doc.exitFullscreen();
        } else {
            await doc.webkitExitFullscreen?.();
        }
    }

    private isNativeFullscreen(): boolean {
        const target = this.getTarget();
        const root = target.getRootNode() as Document | ShadowRoot;
        const doc = document as Document & WebkitDocument;
        const current = root.fullscreenElement ?? doc.fullscreenElement ?? doc.webkitFullscreenElement ?? null;
        // Elements inside a shadow root are retargeted to the host at document level.
        return current !== null && (current === target || current === this.host);
    }

    private enterOverlay(target: HTMLElement): void {
        this.overlayTarget = target;
        this.savedStyle = target.style.cssText;
        this.savedRootOverflow = document.documentElement.style.overflow;
        Object.entries(OVERLAY_STYLES).forEach(([prop, value]) => target.style.setProperty(prop, value, 'important'));
        document.documentElement.style.overflow = 'hidden';
        document.addEventListener('keydown', this.onKeyDown, true);
        this.setMode('overlay');
    }

    private exitOverlay(): void {
        if (!this.overlayTarget) {
            return;
        }

        this.overlayTarget.style.cssText = this.savedStyle;
        document.documentElement.style.overflow = this.savedRootOverflow;
        document.removeEventListener('keydown', this.onKeyDown, true);
        this.overlayTarget = null;
    }

    private setMode(mode: FullscreenMode | null): void {
        if (this.mode === mode) {
            return;
        }

        this.mode = mode;
        if (mode) {
            this.host.setAttribute(FULLSCREEN_ATTRIBUTE, mode);
            this.acquireWakeLock();
        } else {
            this.host.removeAttribute(FULLSCREEN_ATTRIBUTE);
            this.releaseWakeLock();
        }

        this.host.requestUpdate();
        this.options.onChange?.(mode);
    }

    private acquireWakeLock(): void {
        const wakeLock = (navigator as Navigator & WakeLockNavigator).wakeLock;
        if (!this.options.wakeLock || !wakeLock || this.wakeLockSentinel) {
            return;
        }

        wakeLock.request('screen')
            .then(sentinel => {
                if (this.active) {
                    this.wakeLockSentinel = sentinel;
                } else {
                    sentinel.release().catch(() => undefined);
                }
            })
            .catch(() => undefined);
    }

    private releaseWakeLock(): void {
        this.wakeLockSentinel?.release().catch(() => undefined);
        this.wakeLockSentinel = null;
    }

    private onFullscreenChange = (): void => {
        if (this.isNativeFullscreen()) {
            this.setMode('native');
        } else if (this.mode === 'native') {
            this.setMode(null);
        }
    };

    private onKeyDown = (event: KeyboardEvent): void => {
        if (event.key === 'Escape' && this.mode === 'overlay') {
            event.preventDefault();
            this.exit().catch(() => undefined);
        }
    };

    private onVisibilityChange = (): void => {
        // The browser releases wake locks when the page is hidden; re-acquire on return.
        if (document.visibilityState === 'visible' && this.active) {
            this.wakeLockSentinel = null;
            this.acquireWakeLock();
        }
    };
}
