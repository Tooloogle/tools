import { TimerStatus } from './timer-state.js';

const FINISHED = "Time's up!";

// Shared by all instances, so one timer never takes another's output for the page title.
const claims = new Map<DocumentTitle, string>();
let base = '';
let written: string | null = null;

function write(): void {
    const prefixes = [...claims.values()];
    const prefix = prefixes.includes(FINISHED) ? FINISHED : prefixes[prefixes.length - 1];
    if (!prefix) {
        if (written !== null && document.title === written) {
            document.title = base;
        }

        written = null;
        return;
    }

    if (document.title !== written) {
        base = document.title;
    }

    written = [prefix, base].filter(Boolean).join(' - ');
    if (document.title !== written) {
        document.title = written;
    }
}

/**
 * Shows the timer in the tab title without clobbering titles set by the page.
 * With several timers, a finished one wins, then the one that claimed the title last.
 */
export class DocumentTitle {
    show(status: TimerStatus, time: string): void {
        const prefixes: Record<TimerStatus, string> = {
            idle: '',
            running: time,
            paused: `Paused ${time}`,
            finished: FINISHED,
        };
        const prefix = prefixes[status];
        if (!prefix) {
            this.restore();
            return;
        }

        claims.set(this, prefix);
        write();
    }

    restore(): void {
        if (claims.delete(this)) {
            write();
        }
    }
}
