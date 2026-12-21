export interface CountdownParts {
    days: number;
    hours: number;
    minutes: number;
    seconds: number;
    done: boolean;
}

export function getCountdownParts(target: Date, now: Date = new Date()): CountdownParts {
    const ms = target.getTime() - now.getTime();
    if (ms <= 0) {
        return { days: 0, hours: 0, minutes: 0, seconds: 0, done: true };
    }

    return {
        days: Math.floor(ms / 864e5),
        hours: Math.floor(ms / 36e5) % 24,
        minutes: Math.floor(ms / 6e4) % 60,
        seconds: Math.floor(ms / 1e3) % 60,
        done: false,
    };
}

/** Next occurrence (local time) of month/day at midnight; month is 0-based. */
export function nextOccurrence(month: number, day: number, now: Date = new Date()): Date {
    const thisYear = new Date(now.getFullYear(), month, day);
    return thisYear.getTime() > now.getTime() ? thisYear : new Date(now.getFullYear() + 1, month, day);
}
