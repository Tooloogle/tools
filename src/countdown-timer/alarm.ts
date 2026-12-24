const BEEP_HZ = 880;
const BEEP_SECONDS = 0.12;
// Five bursts of three beeps, one burst per second.
const BEEP_OFFSETS = [0, 1, 2, 3, 4].flatMap(second => [second, second + 0.2, second + 0.4]);

type AudioContextClass = typeof AudioContext;

function audioContextClass(): AudioContextClass | undefined {
    return window.AudioContext ?? (window as { webkitAudioContext?: AudioContextClass }).webkitAudioContext;
}

/**
 * Generated beeps scheduled on the audio clock, so they start on time even when
 * a background tab's JavaScript timers are throttled.
 */
export class Alarm {
    private context: AudioContext | null = null;
    private output: GainNode | null = null;
    private oscillators: OscillatorNode[] = [];
    private startsAt = 0;

    constructor(private readonly onStateChange: () => void) {}

    get ready(): boolean {
        return this.context?.state === 'running';
    }

    /** Browsers only let audio start after a user gesture, so call this from click handlers. */
    unlock(): void {
        const Context = audioContextClass();
        if (!Context) {
            return;
        }

        if (!this.context) {
            this.context = new Context();
            this.context.onstatechange = () => this.onStateChange();
        }

        if (!this.ready) {
            this.context.resume().catch(() => undefined);
        }
    }

    schedule(delayMs: number): void {
        this.cancel();
        if (!this.context || !this.ready) {
            return;
        }

        this.output = this.context.createGain();
        this.output.gain.value = 0.2;
        this.output.connect(this.context.destination);
        this.startsAt = this.context.currentTime + delayMs / 1000;
        for (const offset of BEEP_OFFSETS) {
            this.beep(this.context, this.output, this.startsAt + offset);
        }
    }

    /** Sounds now, unless the scheduled alarm has already started. */
    ring(): void {
        if (!this.output || !this.context || this.startsAt > this.context.currentTime + 0.5) {
            this.schedule(0);
        }
    }

    cancel(): void {
        // Disconnecting alone would keep pending oscillators alive until their scheduled stop.
        for (const oscillator of this.oscillators) {
            oscillator.stop();
            oscillator.disconnect();
        }

        this.oscillators = [];
        this.output?.disconnect();
        this.output = null;
    }

    close(): void {
        this.cancel();
        if (this.context) {
            this.context.onstatechange = null;
            this.context.close().catch(() => undefined);
            this.context = null;
        }
    }

    private beep(context: AudioContext, output: GainNode, at: number): void {
        const oscillator = context.createOscillator();
        oscillator.type = 'square';
        oscillator.frequency.value = BEEP_HZ;
        oscillator.connect(output);
        oscillator.start(at);
        oscillator.stop(at + BEEP_SECONDS);
        this.oscillators.push(oscillator);
    }
}
