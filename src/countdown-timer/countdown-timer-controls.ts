import { html, nothing, TemplateResult } from 'lit';
import { live } from 'lit/directives/live.js';
import { TimeFields, TimerStatus } from './timer-state.js';

const PRESET_MINUTES = [1, 5, 10, 15];
const FIELDS: { name: keyof TimeFields; label: string; max: number }[] = [
    { name: 'hours', label: 'Hours', max: 99 },
    { name: 'minutes', label: 'Minutes', max: 59 },
    { name: 'seconds', label: 'Seconds', max: 59 },
];
const PRIMARY_LABELS: Record<TimerStatus, string> = {
    idle: 'Start',
    running: 'Pause',
    paused: 'Resume',
    finished: 'Start',
};

type Handler = (event: Event) => void;

export interface ActionOptions {
    status: TimerStatus;
    duration: number;
    onReset: Handler;
    onAddMinute: Handler;
    /** Omit inside a form, where the primary button submits it. */
    onPrimary?: Handler;
}

export function actionButtons(options: ActionOptions): TemplateResult {
    const { status, duration, onReset, onAddMinute, onPrimary } = options;
    return html`<div class="flex gap-2 flex-wrap justify-center">
        <button type=${onPrimary ? 'button' : 'submit'} data-action="primary" class="btn btn-blue"
            ?disabled=${status === 'idle' && duration === 0}
            @click=${onPrimary ?? nothing}>${PRIMARY_LABELS[status]}</button>
        <button type="button" data-action="reset"
            class="btn bg-gray-600 hover:bg-gray-700 dark:bg-gray-600 dark:hover:bg-gray-500"
            ?disabled=${status === 'idle'} @click=${onReset}>Reset</button>
        <button type="button" data-action="add-minute" class="btn btn-green" @click=${onAddMinute}>+1 min</button>
    </div>`;
}

export function durationInputs(fields: TimeFields, locked: boolean, onInput: Handler): TemplateResult {
    const inputs = FIELDS.map(({ name, label, max }) => html`
        <label class="flex flex-col items-center gap-1 text-sm text-gray-600 dark:text-gray-400">
            ${label}
            <input class="form-input w-20 text-center text-gray-900 dark:text-gray-100 disabled:opacity-60"
                type="number" inputmode="numeric" min="0" max=${max} name=${name}
                .value=${fields[name]} ?disabled=${locked} @input=${onInput} />
        </label>`);
    return html`<div class="flex justify-center gap-2">${inputs}</div>`;
}

export function presetButtons(onPreset: Handler): TemplateResult {
    const buttons = PRESET_MINUTES.map(minutes => html`
        <button type="button" class="btn btn-blue btn-sm" data-minutes=${minutes}
            @click=${onPreset}>${minutes} min</button>`);
    return html`<div class="flex gap-2 flex-wrap justify-center" role="group" aria-label="Quick start">
        ${buttons}
    </div>`;
}

export interface AlertOptions {
    soundOn: boolean;
    notifyChecked: boolean;
    notifyDenied: boolean;
    notifySupported: boolean;
    onSoundChange: Handler;
    onNotifyChange: Handler;
}

export function alertOptions(options: AlertOptions): TemplateResult {
    const { soundOn, notifyChecked, notifyDenied, notifySupported, onSoundChange, onNotifyChange } = options;
    const notify = html`<label class="flex items-center gap-2 cursor-pointer">
        <input type="checkbox" name="notify" .checked=${live(notifyChecked)} @change=${onNotifyChange} />
        Notify me
    </label>`;
    const denied = html`<p class="text-center text-sm text-red-600 dark:text-red-400" role="alert">
        Notifications are not allowed for this site.
    </p>`;
    return html`
        <div class="flex flex-wrap justify-center gap-4 text-sm text-gray-600 dark:text-gray-400">
            <label class="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" name="sound" .checked=${live(soundOn)} @change=${onSoundChange} />
                Alarm sound
            </label>
            ${notifySupported ? notify : nothing}
        </div>
        ${notifyDenied ? denied : nothing}`;
}
