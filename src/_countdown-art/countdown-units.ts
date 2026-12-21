/**
 * Minimal shape the presentational pieces render. Any countdown model with
 * these four whole-number fields (e.g. `CountdownParts`) can be passed in.
 */
export interface CountdownUnits {
    days: number;
    hours: number;
    minutes: number;
    seconds: number;
}

export const UNIT_KEYS = ['days', 'hours', 'minutes', 'seconds'] as const;
export type UnitKey = typeof UNIT_KEYS[number];

export const UNIT_LABELS: Record<UnitKey, string> = {
    days: 'Days',
    hours: 'Hours',
    minutes: 'Minutes',
    seconds: 'Seconds',
};

/** Compact labels swapped in by a container query on very narrow timers. */
export const UNIT_SHORT_LABELS: Record<UnitKey, string> = {
    days: 'Days',
    hours: 'Hrs',
    minutes: 'Min',
    seconds: 'Sec',
};

const UNIT_WORDS: Record<UnitKey, [string, string]> = {
    days: ['day', 'days'],
    hours: ['hour', 'hours'],
    minutes: ['minute', 'minutes'],
    seconds: ['second', 'seconds'],
};

export function wholeUnit(value: number): number {
    return Number.isFinite(value) ? Math.max(0, Math.floor(value)) : 0;
}

export function pad2(value: number): string {
    return String(wholeUnit(value)).padStart(2, '0');
}

/** Plain-language reading of the countdown for assistive technology. */
export function describeCountdown(units: CountdownUnits, label?: string): string {
    const text = UNIT_KEYS.map(key => {
        const value = wholeUnit(units[key]);
        const [one, many] = UNIT_WORDS[key];
        return `${value} ${value === 1 ? one : many}`;
    }).join(', ');

    return label ? `${label}: ${text}` : text;
}
