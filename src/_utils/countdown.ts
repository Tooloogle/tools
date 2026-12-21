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

export interface CountdownTotals {
    totalDays: number;
    totalHours: number;
    totalMinutes: number;
    totalSeconds: number;
    done: boolean;
}

/** Whole units remaining, each counted independently (e.g. 1 day 2 hours = 26 total hours). */
export function getCountdownTotals(target: Date, now: Date = new Date()): CountdownTotals {
    const ms = Math.max(0, target.getTime() - now.getTime());
    return {
        totalDays: Math.floor(ms / 864e5),
        totalHours: Math.floor(ms / 36e5),
        totalMinutes: Math.floor(ms / 6e4),
        totalSeconds: Math.floor(ms / 1e3),
        done: ms === 0,
    };
}

function plural(value: number, unit: string): string {
    return `${value} ${unit}${value === 1 ? '' : 's'}`;
}

/** English sentence form, e.g. "12 days, 7 hours, 56 minutes, 48 seconds". */
export function formatCountdownSentence(parts: Pick<CountdownParts, 'days' | 'hours' | 'minutes' | 'seconds'>): string {
    return [
        plural(parts.days, 'day'),
        plural(parts.hours, 'hour'),
        plural(parts.minutes, 'minute'),
        plural(parts.seconds, 'second'),
    ].join(', ');
}

export interface FormattedTarget {
    /** Full localized date, e.g. "Friday, 1 January 2027". */
    date: string;
    /** IANA zone used for formatting, e.g. "Asia/Kolkata" (as given, else as resolved by the runtime). */
    timeZone: string;
    /** Localized long zone name, e.g. "India Standard Time". */
    timeZoneName: string;
}

export interface FormatTargetOptions {
    /** Defaults to the viewer's locale. */
    locale?: string;
    /** Defaults to the viewer's time zone. */
    timeZone?: string;
}

/** Formats the target date with the viewer's (or given) time zone via Intl. */
export function formatTargetDate(target: Date, options: FormatTargetOptions = {}): FormattedTarget {
    const { locale, timeZone } = options;
    const date = new Intl.DateTimeFormat(locale, { dateStyle: 'full', timeZone }).format(target);
    const zoneFormat = new Intl.DateTimeFormat(locale, { timeZone, timeZoneName: 'long' });
    const resolvedZone = timeZone ?? zoneFormat.resolvedOptions().timeZone;
    const timeZoneName = zoneFormat.formatToParts(target).find(p => p.type === 'timeZoneName')?.value ?? resolvedZone;

    return { date, timeZone: resolvedZone, timeZoneName };
}

export interface EvergreenOccasion {
    /** The occasion being celebrated or counted down to (local midnight). */
    target: Date;
    /** Year of `target`, e.g. for "Happy New Year 2027" or "Christmas 2026". */
    year: number;
    /** True while inside the hold window that starts on the occasion day. */
    celebrating: boolean;
}

/**
 * Selects the current occasion for a yearly countdown (local dates, month 0-based).
 * The occasion is "celebrating" for `holdDays` calendar days starting on the day,
 * then rolls over to next year's occurrence.
 */
export function getEvergreenOccasion(month: number, day: number, holdDays: number, now: Date = new Date()): EvergreenOccasion {
    const hold = Math.max(0, Math.floor(holdDays));
    for (const year of [now.getFullYear(), now.getFullYear() - 1]) {
        const start = new Date(year, month, day);
        const end = new Date(year, month, day + hold);
        if (now.getTime() >= start.getTime() && now.getTime() < end.getTime()) {
            return { target: start, year, celebrating: true };
        }
    }

    const target = nextOccurrence(month, day, now);
    return { target, year: target.getFullYear(), celebrating: false };
}

/** New Year: "Happy New Year" on Jan 1 and Jan 2, counting down to next Jan 1 from Jan 3. */
export function getNewYearOccasion(now: Date = new Date()): EvergreenOccasion {
    return getEvergreenOccasion(0, 1, 2, now);
}

/** Christmas: celebrating on Dec 25 only, counting down to the next Dec 25 otherwise. */
export function getChristmasOccasion(now: Date = new Date()): EvergreenOccasion {
    return getEvergreenOccasion(11, 25, 1, now);
}
