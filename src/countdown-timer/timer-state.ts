import { CountdownUnits, pad2 } from '../_countdown-art/countdown-units.js';

export const MAX_DURATION_MS = (99 * 3600 + 59 * 60 + 59) * 1000;

export type TimerStatus = 'idle' | 'running' | 'paused' | 'finished';

export interface Timer {
    readonly status: TimerStatus;
    /** Configured length, restored by reset. */
    readonly duration: number;
    /** Time left while not running. */
    readonly remaining: number;
    /** Epoch ms at which a running timer ends. */
    readonly endsAt: number;
}

export interface TimeFields {
    hours: string;
    minutes: string;
    seconds: string;
}

type FieldValue = string | null | undefined;

function clampDuration(ms: number): number {
    return Math.min(MAX_DURATION_MS, Math.max(0, ms));
}

function wholeNumber(value: FieldValue): number {
    const number = Number(value);
    return Number.isFinite(number) && number > 0 ? Math.floor(number) : 0;
}

/** Milliseconds for user-typed values; anything invalid or negative counts as zero. */
export function durationFrom(hours: FieldValue, minutes: FieldValue, seconds: FieldValue): number {
    const total = wholeNumber(hours) * 3600 + wholeNumber(minutes) * 60 + wholeNumber(seconds);
    return clampDuration(total * 1000);
}

// Rounds up so a new timer shows its full length and zero only appears once time is up.
function splitTime(ms: number): [number, number, number] {
    const total = Math.ceil(ms / 1000);
    return [Math.floor(total / 3600), Math.floor(total / 60) % 60, total % 60];
}

export function formatTime(ms: number): string {
    return splitTime(ms).map(pad2).join(':');
}

/** The same rounded time as separate units, with hours running past 24. */
export function timeUnits(ms: number): CountdownUnits {
    const [hours, minutes, seconds] = splitTime(ms);
    return { days: 0, hours, minutes, seconds };
}

export function toTimeFields(ms: number): TimeFields {
    const [hours, minutes, seconds] = splitTime(ms).map(String);
    return { hours, minutes, seconds };
}

export function createTimer(duration: number): Timer {
    const ms = clampDuration(duration);
    return { status: 'idle', duration: ms, remaining: ms, endsAt: 0 };
}

export function timeLeft(timer: Timer, now: number): number {
    return timer.status === 'running' ? Math.max(0, timer.endsAt - now) : timer.remaining;
}

function run(timer: Timer, remaining: number, now: number): Timer {
    return { ...timer, status: 'running', remaining, endsAt: now + remaining };
}

/** Starts or resumes; a finished timer starts over. */
export function startTimer(timer: Timer, now: number): Timer {
    const remaining = timer.status === 'finished' ? timer.duration : timer.remaining;
    return timer.status === 'running' || remaining <= 0 ? timer : run(timer, remaining, now);
}

/** Marks a running timer as finished once its end time has passed. */
export function settleTimer(timer: Timer, now: number): Timer {
    return timer.status === 'running' && timeLeft(timer, now) === 0
        ? { ...timer, status: 'finished', remaining: 0 }
        : timer;
}

export function pauseTimer(timer: Timer, now: number): Timer {
    const settled = settleTimer(timer, now);
    return settled.status === 'running'
        ? { ...settled, status: 'paused', remaining: timeLeft(settled, now) }
        : settled;
}

/** Adds time: lengthens an idle timer, or restarts a finished one for just the extra time. */
export function extendTimer(timer: Timer, ms: number, now: number): Timer {
    if (timer.status === 'idle') {
        return createTimer(timer.duration + ms);
    }

    const remaining = clampDuration(timeLeft(timer, now) + ms);
    return timer.status === 'paused' ? { ...timer, remaining } : run(timer, remaining, now);
}
