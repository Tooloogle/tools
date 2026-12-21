import { ReactiveController, ReactiveControllerHost } from 'lit';
import { isBrowser } from '../_utils/DomUtils.js';
import { lockRootScroll, unlockRootScroll } from './scroll-lock.js';
import {
    exitNativeFullscreen, FULLSCREEN_CHANGE_EVENTS, isFullscreenTarget, nativeFullscreenAvailable, NativeFullscreenRequest, requestNativeFullscreen,
} from './native-fullscreen.js';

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

/**
 * Fullscreen for a host (or an element in its shadow root). Uses the Fullscreen API
 * where available and falls back to a fixed full-viewport overlay (e.g. iPhone Safari).
 * Esc exits the overlay; the browser handles Esc for native fullscreen. Exits on disconnect.
 */
export class FullscreenController implements ReactiveController {
    mode: FullscreenMode | null = null;

    // At most one native request is in flight. exit() only withdraws interest (wantedToken = 0) and leaves the
    // request to settle, so a late grant is caught and exited; enter() while it is in flight reuses it.
    private requestSeq = 0;
    private wantedToken = 0;
    private inflightToken = 0;
    private inflightSettled: Promise<void> | null = null;
    private abortInflight: (() => void) | null = null;
    private savedStyle = '';
    private overlayTarget: HTMLElement | null = null;
    private wakeLockSentinel: WakeLockSentinelLike | null = null;

    constructor(private readonly host: ReactiveControllerHost & HTMLElement, private readonly options: FullscreenControllerOptions = {}) {
        host.addController(this);
    }

    get active(): boolean {
        return this.mode !== null;
    }

    get nativeSupported(): boolean {
        return isBrowser() && nativeFullscreenAvailable(this.getTarget());
    }

    hostConnected(): void {
        if (isBrowser()) {
            FULLSCREEN_CHANGE_EVENTS.forEach(type => document.addEventListener(type, this.onFullscreenChange));
            document.addEventListener('visibilitychange', this.onVisibilityChange);
        }
    }

    hostDisconnected(): void {
        if (!isBrowser()) {
            return;
        }

        FULLSCREEN_CHANGE_EVENTS.forEach(type => document.removeEventListener(type, this.onFullscreenChange));
        document.removeEventListener('visibilitychange', this.onVisibilityChange);
        // A detached element can't be fullscreen, so stop listening for the in-flight request.
        this.wantedToken = 0;
        this.abortInflight?.();
        if (this.mode === 'native' && this.isNativeFullscreen()) {
            exitNativeFullscreen().catch(() => undefined);
        }

        this.exitOverlay();
        this.setMode(null);
    }

    enter(): Promise<void> {
        if (!isBrowser() || this.mode || !this.host.isConnected) {
            return Promise.resolve();
        }

        if (this.inflightSettled) {
            this.wantedToken = this.inflightToken;
            return this.inflightSettled;
        }

        const target = this.getTarget();
        if (!this.nativeSupported) {
            this.enterOverlay(target);
            return Promise.resolve();
        }

        const token = ++this.requestSeq;
        this.wantedToken = token;
        this.inflightToken = token;
        const request = requestNativeFullscreen(target, () => this.isNativeFullscreen());
        this.abortInflight = request.abort;
        this.inflightSettled = this.settleNative(request, target, token);
        return this.inflightSettled;
    }

    async exit(): Promise<void> {
        this.wantedToken = 0;
        if (this.mode === 'overlay') {
            this.exitOverlay();
        } else if (this.mode === 'native' && this.isNativeFullscreen()) {
            await exitNativeFullscreen().catch(() => undefined);
        }

        this.setMode(null);
    }

    toggle(): Promise<void> {
        return this.active ? this.exit() : this.enter();
    }

    private async settleNative(request: NativeFullscreenRequest, target: HTMLElement, token: number): Promise<void> {
        let granted = false;
        try {
            await request.done;
            granted = true;
        } catch {
            // Denied (e.g. no user gesture) or aborted on disconnect.
        }

        this.inflightToken = 0;
        this.inflightSettled = null;
        this.abortInflight = null;
        if (token !== this.wantedToken) {
            await this.discardStaleGrant(granted);
        } else if (granted) {
            this.setMode('native');
        } else if (this.host.isConnected && !this.mode) {
            this.enterOverlay(target);
        }
    }

    // The entry was withdrawn while its request was in flight; undo a grant that isn't the current mode.
    private async discardStaleGrant(granted: boolean): Promise<void> {
        if (granted && this.mode !== 'native' && this.isNativeFullscreen()) {
            await exitNativeFullscreen().catch(() => undefined);
        }
    }

    private getTarget(): HTMLElement {
        return this.options.target?.() ?? this.host;
    }

    private isNativeFullscreen(): boolean {
        return isFullscreenTarget(this.getTarget(), this.host);
    }

    private enterOverlay(target: HTMLElement): void {
        this.overlayTarget = target;
        this.savedStyle = target.style.cssText;
        Object.entries(OVERLAY_STYLES).forEach(([prop, value]) => target.style.setProperty(prop, value, 'important'));
        lockRootScroll();
        document.addEventListener('keydown', this.onKeyDown, true);
        this.setMode('overlay');
    }

    private exitOverlay(): void {
        if (!this.overlayTarget) {
            return;
        }

        this.overlayTarget.style.cssText = this.savedStyle;
        unlockRootScroll();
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
                // A fast exit/re-enter can leave two requests in flight; keep only one lock.
                if (this.active && !this.wakeLockSentinel) {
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
            if (this.inflightToken && this.inflightToken === this.wantedToken) {
                this.setMode('native');
            } else if (!this.inflightToken && this.mode !== 'native') {
                // A grant nobody is waiting for: never adopt it over an exited state or the overlay.
                // A withdrawn request still in flight is undone by settleNative() instead.
                exitNativeFullscreen().catch(() => undefined);
            }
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
