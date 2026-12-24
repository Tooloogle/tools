import { ReactiveController, ReactiveControllerHost } from 'lit';
import { isBrowser } from '../_utils/DomUtils.js';
import { PersistedChoice } from '../_utils/persisted-choice.js';
import { Alarm } from './alarm.js';
import { DocumentTitle } from './document-title.js';
import { Timer, timeLeft } from './timer-state.js';

type Toggle = 'on' | 'off';

const TOGGLES = ['on', 'off'] as const;

export const SOUND_STORAGE_KEY = 't-countdown-timer-sound';
export const NOTIFY_STORAGE_KEY = 't-countdown-timer-notify';

/** Alarm sound, browser notification and tab title for a countdown timer. */
export class FinishAlerts implements ReactiveController {
    soundOn = true;
    notifyOn = false;
    notifyDenied = false;

    private timer: Timer | null = null;
    private awaitingGesture = false;
    private notifyPending = false;
    private notifyRequest = 0;
    private notification: Notification | null = null;
    private readonly alarm = new Alarm(() => this.onAudioChange());
    private readonly title = new DocumentTitle();
    private readonly soundChoice = new PersistedChoice<Toggle>(SOUND_STORAGE_KEY, TOGGLES, 'on');
    private readonly notifyChoice = new PersistedChoice<Toggle>(NOTIFY_STORAGE_KEY, TOGGLES, 'off');

    constructor(private readonly host: ReactiveControllerHost) {
        host.addController(this);
    }

    /** True when the timer started by itself and the browser is still holding back audio. */
    get soundBlocked(): boolean {
        return this.awaitingGesture && this.soundOn && !this.alarm.ready && this.timer?.status === 'running';
    }

    get notifySupported(): boolean {
        return typeof Notification !== 'undefined';
    }

    /** Stays checked while the permission prompt is open. */
    get notifyChecked(): boolean {
        return this.notifyOn || this.notifyPending;
    }

    hostConnected(): void {
        if (!isBrowser()) {
            return;
        }

        this.soundOn = this.soundChoice.get() === 'on';
        this.notifyOn = this.notifyChoice.get() === 'on'
            && this.notifySupported && Notification.permission === 'granted';
        if (this.timer?.status === 'running') {
            this.startAudio();
        }
    }

    hostDisconnected(): void {
        if (isBrowser()) {
            this.alarm.close();
            this.title.restore();
        }
    }

    autoStart(): void {
        this.awaitingGesture = true;
        this.startAudio();
    }

    /** Call from user gestures so the browser allows audio. */
    unlock(): void {
        this.awaitingGesture = false;
        this.startAudio();
        this.host.requestUpdate();
    }

    update(timer: Timer, time: string): void {
        const previous = this.timer;
        this.timer = timer;
        this.title.show(timer.status, time);
        if (previous?.status === 'running' && timer.status === 'finished') {
            this.alert();
        } else if (previous?.status !== timer.status || previous.endsAt !== timer.endsAt) {
            this.notification?.close();
            this.scheduleAlarm();
        }
    }

    setSound(on: boolean): void {
        this.soundOn = on;
        this.soundChoice.set(on ? 'on' : 'off');
        if (on) {
            this.unlock();
        } else {
            this.alarm.cancel();
            this.host.requestUpdate();
        }
    }

    async setNotify(on: boolean): Promise<void> {
        const request = ++this.notifyRequest;
        this.notifyPending = on;
        const granted = on && await this.requestPermission();
        if (request !== this.notifyRequest) {
            return;
        }

        this.notifyPending = false;
        this.notifyOn = granted;
        this.notifyDenied = on && !granted;
        this.notifyChoice.set(granted ? 'on' : 'off');
        this.host.requestUpdate();
    }

    private async requestPermission(): Promise<boolean> {
        try {
            return await Notification.requestPermission() === 'granted';
        } catch {
            return false;
        }
    }

    private startAudio(): void {
        if (!this.soundOn) {
            return;
        }

        this.alarm.unlock();
        if (this.timer?.status === 'running') {
            this.scheduleAlarm();
        }
    }

    private scheduleAlarm(): void {
        this.alarm.cancel();
        if (this.soundOn && this.timer?.status === 'running') {
            this.alarm.schedule(timeLeft(this.timer, Date.now()));
        }
    }

    // The audio clock stops while a context is suspended, so reschedule whenever its state changes.
    private onAudioChange(): void {
        if (this.timer?.status === 'running') {
            this.scheduleAlarm();
        }

        this.host.requestUpdate();
    }

    private alert(): void {
        if (this.soundOn) {
            this.alarm.ring();
        }

        if (!this.notifyOn) {
            return;
        }

        try {
            this.notification = new Notification("Time's up!", {
                body: 'Your countdown has finished.',
                tag: 'countdown-timer',
            });
        } catch {
            // Some mobile browsers only allow notifications from a service worker.
        }
    }
}
