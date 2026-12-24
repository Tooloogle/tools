import {
    createTimer,
    durationFrom,
    extendTimer,
    formatTime,
    MAX_DURATION_MS,
    pauseTimer,
    settleTimer,
    startTimer,
    timeLeft,
} from './timer-state.js';

describe('countdown-timer state', () => {
    it('treats invalid values as zero and clamps to 99:59:59', () => {
        expect(durationFrom('abc', '-5', null)).toBe(0);
        expect(durationFrom(null, '90', '1.9')).toBe(5_401_000);
        expect(durationFrom('1e9', '0', '0')).toBe(MAX_DURATION_MS);
    });

    it('rounds up so zero only shows when time is up', () => {
        expect(formatTime(60_000)).toBe('00:01:00');
        expect(formatTime(59_001)).toBe('00:01:00');
        expect(formatTime(1)).toBe('00:00:01');
        expect(formatTime(0)).toBe('00:00:00');
    });

    it('keeps the remaining time across pause and resume', () => {
        const paused = pauseTimer(startTimer(createTimer(10_000), 1000), 4000);
        expect(paused.status).toBe('paused');
        expect(timeLeft(paused, 60_000)).toBe(7000);
        expect(startTimer(paused, 60_000).endsAt).toBe(67_000);
    });

    it('finishes at the end time, even when paused late, and can start over', () => {
        const running = startTimer(createTimer(5000), 0);
        expect(settleTimer(running, 4999).status).toBe('running');
        expect(pauseTimer(running, 6000).status).toBe('finished');

        const restarted = startTimer(settleTimer(running, 5000), 9000);
        expect(timeLeft(restarted, 9000)).toBe(5000);
    });

    it('does not start an empty timer', () => {
        expect(startTimer(createTimer(0), 0).status).toBe('idle');
    });

    it('adds time according to the current status', () => {
        const idle = createTimer(5000);
        expect(extendTimer(idle, 60_000, 0).duration).toBe(65_000);

        const running = startTimer(idle, 0);
        expect(extendTimer(running, 60_000, 1000).endsAt).toBe(65_000);
        expect(extendTimer(pauseTimer(running, 1000), 60_000, 9000).remaining).toBe(64_000);

        const again = extendTimer(settleTimer(running, 5000), 60_000, 8000);
        expect(again).toMatchObject({ status: 'running', endsAt: 68_000, duration: 5000 });
    });
});
