import { jest } from '@jest/globals';
import './countdown-timer.js';
import type { CountdownTimer } from './countdown-timer.js';
import { NOTIFY_STORAGE_KEY, SOUND_STORAGE_KEY } from './finish-alerts.js';

interface FakeOutput {
    connected: boolean;
    beeps: number[];
}

class FakeAudioContext {
    static current: FakeAudioContext;
    static blocked = false;

    state = FakeAudioContext.blocked ? 'suspended' : 'running';
    currentTime = 0;
    destination = {};
    onstatechange: (() => void) | null = null;
    outputs: FakeOutput[] = [];
    /** Oscillators not yet stopped early; these would stay alive until their scheduled stop. */
    pending = 0;

    constructor() {
        FakeAudioContext.current = this;
    }

    /** Start time of each alarm that has not been silenced. */
    get alarms(): number[] {
        return this.outputs.filter(output => output.connected).map(output => output.beeps[0]);
    }

    createGain() {
        const output = { connected: true, beeps: [] as number[] };
        this.outputs.push(output);
        return Object.assign(output, {
            gain: { value: 1 },
            connect: () => undefined,
            disconnect: () => { output.connected = false; },
        });
    }

    createOscillator() {
        let output: FakeOutput;
        this.pending++;
        return {
            type: '',
            frequency: { value: 0 },
            connect: (node: FakeOutput) => { output = node; },
            disconnect: () => undefined,
            start: (at: number) => { output.beeps.push(at); },
            stop: (at?: number) => {
                if (at === undefined) {
                    this.pending--;
                }
            },
        };
    }

    resume() {
        if (FakeAudioContext.blocked) {
            return new Promise<void>(() => undefined);
        }

        this.state = 'running';
        this.onstatechange?.();
        return Promise.resolve();
    }

    close() {
        this.state = 'closed';
        return Promise.resolve();
    }
}

class FakeNotification {
    static permission = 'default';
    static answer = 'granted';
    static shown: string[] = [];
    static requestPermission = jest.fn(async () => {
        FakeNotification.permission = FakeNotification.answer;
        return FakeNotification.answer;
    });

    constructor(title: string) {
        FakeNotification.shown.push(title);
    }

    close() {}
}

describe('countdown-timer finish alerts', () => {
    async function mount(): Promise<CountdownTimer> {
        const component = document.createElement('countdown-timer') as CountdownTimer;
        document.body.appendChild(component);
        await component.updateComplete;
        return component;
    }

    const find = <T extends Element = HTMLButtonElement>(component: CountdownTimer, selector: string) =>
        component.shadowRoot!.querySelector<T & Element>(selector);

    async function click(component: CountdownTimer, selector: string) {
        find<HTMLElement>(component, selector)!.click();
        await component.updateComplete;
    }

    const primary = 'button[type="submit"]';

    beforeEach(() => {
        jest.useFakeTimers();
        document.title = 'Tools';
        FakeAudioContext.blocked = false;
        FakeNotification.permission = 'default';
        FakeNotification.answer = 'granted';
        FakeNotification.shown = [];
        FakeNotification.requestPermission.mockClear();
        Object.assign(window, { AudioContext: FakeAudioContext });
        Object.assign(globalThis, { Notification: FakeNotification });
    });

    afterEach(async () => {
        document.body.innerHTML = '';
        localStorage.clear();
        jest.useRealTimers();
        window.history.replaceState({}, '', '/');
        Reflect.deleteProperty(window, 'AudioContext');
        Reflect.deleteProperty(globalThis, 'Notification');
        // Lets jsdom's queued localStorage timers run before the environment is torn down.
        await new Promise(resolve => setTimeout(resolve, 0));
    });

    it('keeps one alarm scheduled at the end time and drops it on pause or reset', async () => {
        const component = await mount();
        await click(component, 'button[data-minutes="1"]');
        const audio = FakeAudioContext.current;
        expect(audio.alarms).toEqual([60]);

        jest.advanceTimersByTime(20_000);
        await click(component, primary);
        expect(audio.alarms).toEqual([]);
        expect(audio.pending).toBe(0);

        await click(component, primary);
        expect(audio.alarms).toEqual([40]);
        expect(audio.pending).toBe(15);

        await click(component, 'button[data-action="reset"]');
        expect(audio.alarms).toEqual([]);
        expect(audio.pending).toBe(0);
    });

    it('does not ring twice when the scheduled alarm has already sounded', async () => {
        const component = await mount();
        await click(component, 'button[data-minutes="1"]');
        const audio = FakeAudioContext.current;
        audio.currentTime = 60;
        jest.advanceTimersByTime(61_000);

        expect(component.display).toBe('00:00:00');
        expect(audio.outputs).toHaveLength(1);
        expect(audio.alarms).toEqual([60]);
    });

    it('rings at once if the audio clock has fallen behind', async () => {
        const component = await mount();
        await click(component, 'button[data-minutes="1"]');
        const audio = FakeAudioContext.current;
        audio.currentTime = 10;
        jest.advanceTimersByTime(61_000);

        expect(audio.alarms).toEqual([10]);
    });

    it('offers to enable sound when a link starts the timer and audio is blocked', async () => {
        FakeAudioContext.blocked = true;
        window.history.replaceState({}, '', '/?m=1');
        const component = await mount();
        expect(FakeAudioContext.current.alarms).toEqual([]);

        FakeAudioContext.blocked = false;
        await click(component, 'button[data-action="enable-sound"]');

        expect(FakeAudioContext.current.alarms).toEqual([60]);
        expect(find(component, 'button[data-action="enable-sound"]')).toBeNull();
    });

    it('remembers that sound is off and schedules nothing', async () => {
        const component = await mount();
        await click(component, 'input[name="sound"]');
        await click(component, 'button[data-minutes="1"]');

        expect(localStorage.getItem(SOUND_STORAGE_KEY)).toBe('off');
        expect(component.shadowRoot!.querySelector<HTMLInputElement>('input[name="sound"]')!.checked).toBe(false);
        expect(FakeAudioContext.current?.alarms ?? []).toEqual([]);
    });

    it('shows progress in the tab title and restores it', async () => {
        const component = await mount();
        await click(component, 'button[data-minutes="1"]');
        expect(document.title).toBe('00:01:00 - Tools');
        await click(component, primary);
        expect(document.title).toBe('Paused 00:01:00 - Tools');
        await click(component, primary);
        jest.advanceTimersByTime(61_000);
        expect(document.title).toBe("Time's up! - Tools");

        component.remove();
        expect(document.title).toBe('Tools');
    });

    it('keeps a single title prefix with two timers and restores it once both are gone', async () => {
        const first = await mount();
        const second = await mount();
        await click(first, 'button[data-minutes="1"]');
        await click(second, 'button[data-minutes="5"]');
        jest.advanceTimersByTime(1000);
        expect(document.title).toBe('00:04:59 - Tools');

        jest.advanceTimersByTime(60_000);
        expect(document.title).toBe("Time's up! - Tools");

        first.remove();
        expect(document.title).toBe('00:03:59 - Tools');
        second.remove();
        expect(document.title).toBe('Tools');
    });

    it('lets unchecking win over a permission request that is still pending', async () => {
        let grant = (_answer: string) => {};
        FakeNotification.requestPermission.mockImplementationOnce(() => new Promise<string>(resolve => {
            grant = resolve;
        }));
        const component = await mount();
        const checkbox = find<HTMLInputElement>(component, 'input[name="notify"]')!;
        await click(component, 'button[data-minutes="1"]');
        await click(component, 'input[name="notify"]');
        jest.advanceTimersByTime(1000);
        await component.updateComplete;
        expect(checkbox.checked).toBe(true);

        await click(component, 'input[name="notify"]');
        FakeNotification.permission = 'granted';
        grant('granted');
        await component.updateComplete;
        jest.advanceTimersByTime(61_000);

        expect(checkbox.checked).toBe(false);
        expect(localStorage.getItem(NOTIFY_STORAGE_KEY)).toBe('off');
        expect(FakeNotification.shown).toEqual([]);
    });

    it('notifies on finish only after permission is granted from the checkbox', async () => {
        const component = await mount();
        expect(FakeNotification.requestPermission).not.toHaveBeenCalled();

        await click(component, 'input[name="notify"]');
        await click(component, 'button[data-minutes="1"]');
        jest.advanceTimersByTime(61_000);

        expect(localStorage.getItem(NOTIFY_STORAGE_KEY)).toBe('on');
        expect(FakeNotification.shown).toEqual(["Time's up!"]);
    });

    it('clears the notification option when the permission request fails', async () => {
        FakeNotification.requestPermission.mockImplementationOnce(() => Promise.reject(new Error('unavailable')));
        const component = await mount();
        await click(component, 'input[name="notify"]');
        await component.updateComplete;

        expect(find<HTMLInputElement>(component, 'input[name="notify"]')!.checked).toBe(false);
        expect(find(component, '[role="alert"]')!.textContent).toContain('not allowed');
    });

    it('unchecks the notification option and explains when permission is refused', async () => {
        FakeNotification.answer = 'denied';
        const component = await mount();
        await click(component, 'input[name="notify"]');
        await component.updateComplete;

        expect(component.shadowRoot!.querySelector<HTMLInputElement>('input[name="notify"]')!.checked).toBe(false);
        expect(find(component, '[role="alert"]')!.textContent).toContain('not allowed');
    });
});
