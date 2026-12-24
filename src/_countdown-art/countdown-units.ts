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

/** Units to show; `hideDays` suits durations that count hours past 24. */
export function unitKeys(hideDays = false): readonly UnitKey[] {
    return hideDays ? UNIT_KEYS.filter(key => key !== 'days') : UNIT_KEYS;
}

/** Plain-language reading of the countdown for assistive technology. */
export function describeCountdown(units: CountdownUnits, label?: string, hideDays = false): string {
    const text = unitKeys(hideDays).map(key => {
        const value = wholeUnit(units[key]);
        const [one, many] = UNIT_WORDS[key];
        return `${value} ${value === 1 ? one : many}`;
    }).join(', ');

    return label ? `${label}: ${text}` : text;
}
