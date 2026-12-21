import { ReactiveController, ReactiveControllerHost } from 'lit';
import { isBrowser } from '../_utils/DomUtils.js';

export interface TickControllerOptions {
    /** Stop ticking while the tab is hidden and catch up when visible again. Default true. */
    pauseWhenHidden?: boolean;
    /** Called after `now` updates on each tick. */
    onTick?: (now: Date) => void;
}

/**
 * Updates `now` and re-renders the host on every wall-clock second boundary.
 * Starts on connect, cleans up on disconnect, and is inert outside the browser (SSR).
 */
export class TickController implements ReactiveController {
    now = new Date();

    private timeoutId: ReturnType<typeof setTimeout> | null = null;
    private readonly pauseWhenHidden: boolean;

    constructor(private readonly host: ReactiveControllerHost, private readonly options: TickControllerOptions = {}) {
        this.pauseWhenHidden = options.pauseWhenHidden ?? true;
        host.addController(this);
    }

    get running(): boolean {
        return this.timeoutId !== null;
    }

    hostConnected(): void {
        if (!isBrowser()) {
            return;
        }

        if (this.pauseWhenHidden) {
            document.addEventListener('visibilitychange', this.onVisibilityChange);
        }

        if (!this.isHidden()) {
            this.tick();
        }
    }

    hostDisconnected(): void {
        this.stop();
        if (isBrowser()) {
            document.removeEventListener('visibilitychange', this.onVisibilityChange);
        }
    }

    private isHidden(): boolean {
        return this.pauseWhenHidden && document.visibilityState === 'hidden';
    }

    private stop(): void {
        if (this.timeoutId !== null) {
            clearTimeout(this.timeoutId);
            this.timeoutId = null;
        }
    }

    private tick = (): void => {
        this.stop();
        this.now = new Date();
        // Schedule before running callbacks: if onTick disconnects the host, hostDisconnected() clears this timeout.
        // Aim just past the next second boundary so displayed seconds never skip or repeat.
        const delay = 1000 - (Date.now() % 1000) + 5;
        this.timeoutId = setTimeout(this.tick, delay);
        this.host.requestUpdate();
        this.options.onTick?.(this.now);
    };

    private onVisibilityChange = (): void => {
        if (this.isHidden()) {
            this.stop();
        } else if (!this.running) {
            this.tick();
        }
    };
}
