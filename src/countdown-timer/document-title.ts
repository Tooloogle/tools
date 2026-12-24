import { TimerStatus } from './timer-state.js';

/** Shows the timer in the tab title without clobbering titles set by the page. */
export class DocumentTitle {
    private base = '';
    private written: string | null = null;

    show(status: TimerStatus, time: string): void {
        const prefixes: Record<TimerStatus, string> = {
            idle: '',
            running: time,
            paused: `Paused ${time}`,
            finished: "Time's up!",
        };
        const prefix = prefixes[status];
        if (!prefix) {
            this.restore();
            return;
        }

        if (document.title !== this.written) {
            this.base = document.title;
        }

        this.written = [prefix, this.base].filter(Boolean).join(' - ');
        if (document.title !== this.written) {
            document.title = this.written;
        }
    }

    restore(): void {
        if (this.written !== null && document.title === this.written) {
            document.title = this.base;
        }

        this.written = null;
    }
}
