import { html, nothing, type TemplateResult } from 'lit';
import { live } from 'lit/directives/live.js';
import { SANTA_LINK_MAX_FIELD_LENGTH } from '../_utils/secret-santa-link.js';
import {
    avatarHue, CURRENCIES, describeDetails, formatBudget, initials, InviteDetails, MIN_PARTICIPANTS, nextIsoDate,
} from '../_utils/secret-santa-invite.js';
import type { SecretSantaPicker } from './secret-santa-picker.js';

export type Step = 'participants' | 'details' | 'final' | 'invite';
export type ChoiceField = 'group' | 'currency' | 'budget' | 'date';

export const STEPS: Step[] = ['participants', 'details', 'final'];
export const STEP_TITLES: Record<Step, string> = {
    participants: "Who's taking part?",
    details: 'Add the details',
    final: 'Ready to draw',
    invite: 'Invite the group',
};
export const OTHER_BUDGET = 'other';
export const TRUST_LINE = 'Free · No sign-up · No email';
export const DRAW_NOTE = "The draw runs in your browser and no server receives it. Pairings aren't shown to the organiser.";
export const SHARING_NOTE = "Sharing is different: pressing Send on WhatsApp, Email or Text hands that person's whole link, result included, "
    + 'to WhatsApp, your email app or your messaging app as soon as it opens, before you press send.';
export const PRIVACY_NOTE = `${DRAW_NOTE} ${SHARING_NOTE}`;
const GROUP_PRESETS = ['Family Christmas', 'Office Secret Santa', 'Friendsmas', 'The cousins'];
const BUDGET_PRESETS = ['10', '15', '20', '30', '50'];

interface Choice {
    value: string;
    label: string;
}

export function plural(count: number, word: string) {
    return `${count} ${word}${count === 1 ? '' : 's'}`;
}

/** The optional details as they appear in the result, the share message and the links. */
export function inviteDetails(host: SecretSantaPicker): InviteDetails {
    const budget = host.budgetChoice === OTHER_BUDGET ? host.customBudget : host.budgetChoice;
    return {
        groupName: host.groupName.trim().slice(0, SANTA_LINK_MAX_FIELD_LENGTH) || undefined,
        budget: formatBudget(budget, host.currency) || undefined,
        date: host.date || undefined,
    };
}

export function renderAvatar(name: string): TemplateResult {
    return html`<span class="avatar" aria-hidden="true" style="background-color: hsl(${avatarHue(name)} 70% 82%)">${initials(name)}</span>`;
}

export function renderDetailLines(details: InviteDetails): TemplateResult | typeof nothing {
    const lines = describeDetails(details).map(line => html`<li>${line}</li>`);
    return lines.length ? html`<ul class="m-0 grid list-none gap-1 p-0" data-detail-lines>${lines}</ul>` : nothing;
}

function renderStepHeader(host: SecretSantaPicker): TemplateResult {
    const index = STEPS.indexOf(host.step);
    const previous = STEPS[index - 1];
    return html`
        <div class="flex items-center gap-3">
            ${previous ? html`
                <button type="button" class="icon-btn" aria-label="Back to ${STEP_TITLES[previous]}" @click=${host.onBack}>
                    <span aria-hidden="true">&larr;</span>
                </button>` : nothing}
            <div class="progress-track" aria-hidden="true">
                <div class="progress-fill" style="width: ${((index + 1) / STEPS.length) * 100}%"></div>
            </div>
            <span class="muted" data-step-count>Step ${index + 1} of ${STEPS.length}</span>
        </div>
        <h2 class="step-heading" tabindex="-1" data-step-heading>${STEP_TITLES[host.step]}</h2>`;
}

function renderChoices(host: SecretSantaPicker, field: ChoiceField, labelId: string, options: Choice[], selected: string): TemplateResult {
    const buttons = options.map(option => html`
        <button type="button" class="choice" data-field=${field} data-value=${option.value}
            aria-pressed=${option.value === selected ? 'true' : 'false'} @click=${host.onChoice}>${option.label}</button>`);
    return html`<div class="flex flex-wrap gap-2" role="group" aria-labelledby=${labelId}>${buttons}</div>`;
}

function renderChips(host: SecretSantaPicker): TemplateResult {
    if (!host.names.length) {
        const ghosts = [0, 1, 2].map(() => html`<span class="avatar bg-gray-200 dark:bg-gray-700"></span>`);
        return html`
            <div class="empty-state" data-empty>
                <div class="mb-2 flex justify-center gap-1" aria-hidden="true">${ghosts}</div>
                You need at least ${MIN_PARTICIPANTS} participants.
            </div>`;
    }

    const chips = host.names.map((name, index) => html`
        <li class="chip">
            ${renderAvatar(name)}
            <span class="break-all">${name}</span>
            <button type="button" class="icon-btn" aria-label="Remove ${name}" data-remove-index=${index} @click=${host.onRemoveClick}>
                <span aria-hidden="true">&times;</span>
            </button>
        </li>`);
    return html`<ul class="m-0 flex list-none flex-wrap gap-2 p-0" aria-label="Participants (${host.names.length})" data-chips>${chips}</ul>`;
}

export function renderParticipants(host: SecretSantaPicker): TemplateResult {
    const remaining = MIN_PARTICIPANTS - host.names.length;
    return html`
        <span class="badge justify-self-start">${TRUST_LINE}</span>
        ${renderStepHeader(host)}
        <form class="flex gap-2" @submit=${host.onSubmitName}>
            <label class="sr-only" for="participant-input">Add a participant</label>
            <input id="participant-input" class="form-input min-h-11" type="text" autocomplete="off" enterkeyhint="done"
                maxlength=${SANTA_LINK_MAX_FIELD_LENGTH} placeholder="A name, then Enter" aria-describedby="participant-tip"
                .value=${live(host.draft)} @input=${host.onDraftInput} @paste=${host.onPaste} />
            <button type="submit" class="btn btn-green min-h-11 shrink-0 text-xl leading-none" aria-label="Add participant">+</button>
        </form>
        <p class="muted m-0" id="participant-tip">Tip: paste a whole list and each name becomes a chip.</p>
        ${host.notice ? html`<p class="m-0 text-sm text-amber-800 dark:text-amber-200" data-notice>${host.notice}</p>` : nothing}
        ${renderChips(host)}
        <button type="button" class="btn btn-green min-h-11 w-full" data-continue ?disabled=${remaining > 0} @click=${host.onContinue}>
            ${remaining > 0 ? plural(remaining, 'more participant') : 'Continue'}
        </button>
        <p class="muted m-0 text-center">${PRIVACY_NOTE}</p>`;
}

function renderBudget(host: SecretSantaPicker): TemplateResult {
    const budgetOptions = [
        { value: '', label: 'No limit' },
        ...BUDGET_PRESETS.map(value => ({ value, label: `${host.currency}${value}` })),
        { value: OTHER_BUDGET, label: 'Other' },
    ];
    const currencies = CURRENCIES.map(value => ({ value, label: value }));
    return html`
        <div class="grid gap-2">
            <span id="budget-label" class="font-medium">Budget per gift</span>
            <div class="flex flex-wrap items-center gap-2">
                <span id="currency-label" class="muted">Currency</span>
                ${renderChoices(host, 'currency', 'currency-label', currencies, host.currency)}
            </div>
            ${renderChoices(host, 'budget', 'budget-label', budgetOptions, host.budgetChoice)}
            ${host.budgetChoice === OTHER_BUDGET ? html`
                <label class="grid gap-1">
                    <span class="muted">Amount or description</span>
                    <input class="form-input min-h-11" type="text" inputmode="decimal" maxlength="40" placeholder="e.g. 25 or Something handmade"
                        data-custom-budget .value=${host.customBudget} @input=${host.onCustomBudgetInput} />
                </label>` : nothing}
        </div>`;
}

export function renderDetails(host: SecretSantaPicker): TemplateResult {
    const groups = GROUP_PRESETS.map(value => ({ value, label: value }));
    const dates = [
        { value: nextIsoDate(12, 24), label: '24 December' },
        { value: nextIsoDate(12, 25), label: '25 December' },
    ];
    return html`
        ${renderStepHeader(host)}
        <p class="muted m-0">It's all optional, but it helps everyone.</p>
        <div class="grid gap-2">
            <label for="group-name" id="group-label" class="font-medium">Group name</label>
            <input id="group-name" class="form-input min-h-11" type="text" maxlength=${SANTA_LINK_MAX_FIELD_LENGTH} placeholder="e.g. Family Christmas"
                .value=${host.groupName} @input=${host.onGroupInput} />
            ${renderChoices(host, 'group', 'group-label', groups, host.groupName.trim())}
        </div>
        ${renderBudget(host)}
        <div class="grid gap-2">
            <label for="exchange-date" id="date-label" class="font-medium">Exchange date</label>
            ${renderChoices(host, 'date', 'date-label', dates, host.date)}
            <input id="exchange-date" class="form-input min-h-11" type="date" .value=${host.date} @input=${host.onDateInput} />
        </div>
        <button type="button" class="btn btn-green min-h-11 w-full" data-continue @click=${host.onContinue}>Continue</button>`;
}

export function renderFinal(host: SecretSantaPicker): TemplateResult {
    return html`
        ${renderStepHeader(host)}
        <div class="card grid grid-cols-1 gap-2">
            <p class="m-0 text-lg font-semibold" data-participant-count>${plural(host.names.length, 'participant')}</p>
            ${renderDetailLines(host.details)}
        </div>
        ${host.error ? html`<p role="alert" class="m-0 text-red-700 dark:text-red-300">${host.error}</p>` : nothing}
        <button type="button" class="btn btn-green min-h-11 w-full text-base" data-create @click=${host.create}>Create my Secret Santa</button>
        <p class="muted m-0 text-center">${TRUST_LINE}</p>`;
}
