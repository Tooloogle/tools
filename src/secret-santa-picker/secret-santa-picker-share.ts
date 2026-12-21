import { html, nothing, type TemplateResult } from 'lit';
import { hasClipboard, isBrowser } from '../_utils/DomUtils.js';
import { buildWhatsAppUrl } from '../_utils/messaging-links.js';
import { SantaLinkPayload } from '../_utils/secret-santa-link.js';
import { buildEmailUrl, buildSmsUrl, formatExchangeDate } from '../_utils/secret-santa-invite.js';
import { DRAW_NOTE, renderAvatar, renderDetailLines, SHARING_NOTE, STEP_TITLES } from './secret-santa-picker-steps.js';
import type { SecretSantaPicker } from './secret-santa-picker.js';

export type InviteMode = 'links' | 'phone';

export function pageUrl(): string {
    return isBrowser() ? window.location.href.split('#')[0] : '';
}

export function dataIndex(e: Event): number {
    return Number((e.currentTarget as HTMLElement).dataset.index);
}

// Keyboard users can't drag-select text, so focusing the manual-copy box selects it all.
function selectAll(e: FocusEvent) {
    (e.target as HTMLTextAreaElement).select();
}

/** Resolves false when the Clipboard API is missing or the write is refused. */
export async function copyText(text: string): Promise<boolean> {
    if (!hasClipboard()) {
        return false;
    }

    try {
        await navigator.clipboard.writeText(text);
        return true;
    } catch {
        return false;
    }
}

function renderInviteRow(host: SecretSantaPicker, giver: string, index: number): TemplateResult {
    const message = host.message(giver);
    const previewId = `preview-${index}`;
    const open = host.previewFor === giver;
    return html`
        <li class="card grid grid-cols-1 gap-3" data-invite-row>
            <div class="flex items-center gap-2">
                ${renderAvatar(giver)}
                <span class="flex-1 font-semibold break-all">${giver}</span>
                ${host.sent.has(giver) ? html`<span class="badge">Sent</span>` : nothing}
            </div>
            <a class="btn btn-green min-h-11 no-underline" href=${buildWhatsAppUrl('', message)} target="_blank" rel="noopener noreferrer"
                data-index=${index} @click=${host.onShareClick}>Send on WhatsApp<span class="sr-only"> to ${giver}</span></a>
            <div class="grid grid-cols-3 gap-2">
                <button type="button" class="btn-outline" data-index=${index} @click=${host.onCopyClick}>
                    ${host.copiedFor === giver ? 'Copied' : 'Copy'}<span class="sr-only"> message for ${giver}</span>
                </button>
                <a class="btn-outline" href=${buildEmailUrl('Your Secret Santa', message)} data-index=${index} @click=${host.onShareClick}>Email<span class="sr-only"> ${giver}'s link</span></a>
                <a class="btn-outline" href=${buildSmsUrl(message)} data-index=${index} @click=${host.onShareClick}>Text<span class="sr-only"> ${giver}'s link</span></a>
            </div>
            <button type="button" class="btn-outline justify-self-start" aria-expanded=${open ? 'true' : 'false'} aria-controls=${previewId}
                data-index=${index} @click=${host.onPreviewClick}>See the message<span class="sr-only"> for ${giver}</span></button>
            ${open ? html`
                <label class="sr-only" for=${previewId}>Message for ${giver}</label>
                <textarea class="message-preview" id=${previewId} rows="8" readonly data-preview .value=${message} @focus=${selectAll}></textarea>` : nothing}
        </li>`;
}

function renderLinks(host: SecretSantaPicker): TemplateResult {
    const rows = host.names.map((giver, index) => renderInviteRow(host, giver, index));
    return html`
        <p class="muted m-0" data-sharing-note>Send each person their own link. Their result is stored in the link after the <code>#</code>, and opening the link doesn't send that part to any server. ${SHARING_NOTE}</p>
        <p class="m-0 font-medium" data-sent-count>Invited ${host.sent.size} of ${host.names.length}</p>
        <ul class="m-0 grid grid-cols-1 list-none gap-3 p-0" aria-label="Personal links" data-invite-list>${rows}</ul>`;
}

function renderPhoneList(host: SecretSantaPicker): TemplateResult {
    const allSeen = host.phoneSeen.size === host.names.length;
    const items = host.names.map((giver, index) => html`
        <li>
            <button type="button" class="btn-outline w-full justify-start" data-index=${index} @click=${host.onPhonePick}>
                ${renderAvatar(giver)}
                <span class="flex-1 text-left">${giver}</span>
                ${host.phoneSeen.has(giver) ? html`<span class="muted">Seen</span>` : nothing}
            </button>
        </li>`);
    return html`
        <h3 class="m-0 text-lg font-semibold focus:outline-none" tabindex="-1" data-phone-heading>
            ${allSeen ? 'Everyone has seen their result' : 'Tap your name'}
        </h3>
        <p class="muted m-0">Pass this device around. Each person taps their name, checks their result privately, then hides it.</p>
        <ul class="m-0 grid grid-cols-1 list-none gap-2 p-0" aria-label="Participants" data-phone-list>${items}</ul>`;
}

function renderPhone(host: SecretSantaPicker): TemplateResult {
    const giver = host.phoneGiver;
    if (!giver) {
        return renderPhoneList(host);
    }

    if (!host.phoneRevealed) {
        return html`
            <h3 class="m-0 text-lg font-semibold focus:outline-none" tabindex="-1" data-phone-heading>Pass the phone to ${giver}</h3>
            <p class="muted m-0">${giver}, make sure nobody else can see the screen.</p>
            <button type="button" class="btn btn-green min-h-11 w-full" data-phone-reveal @click=${host.revealPhone}>Show my result</button>
            <button type="button" class="btn-outline w-full" @click=${host.onPhoneCancel}>Not me, go back</button>`;
    }

    return html`
        <div class="card grid grid-cols-1 gap-2 text-center" data-phone-result>
            <h3 class="m-0 text-lg font-semibold focus:outline-none" tabindex="-1" data-phone-heading>${giver}, you're buying a gift for</h3>
            <p class="result-name">${host.receiverFor(giver)}</p>
            ${renderDetailLines(host.details)}
        </div>
        <button type="button" class="btn btn-green min-h-11 w-full" data-phone-hide @click=${host.hidePhone}>Hide and pass the phone</button>`;
}

export function renderInvite(host: SecretSantaPicker): TemplateResult {
    return html`
        <h2 class="step-heading" tabindex="-1" data-step-heading>${STEP_TITLES.invite}</h2>
        ${renderDetailLines(host.details)}
        <div class="flex flex-wrap gap-2" role="group" aria-label="How to share">
            <button type="button" class="choice" aria-pressed=${host.mode === 'links' ? 'true' : 'false'} data-mode="links" @click=${host.onModeClick}>Personal links</button>
            <button type="button" class="choice" aria-pressed=${host.mode === 'phone' ? 'true' : 'false'} data-mode="phone" @click=${host.onModeClick}>Pass the phone</button>
        </div>
        ${host.mode === 'links' ? renderLinks(host) : renderPhone(host)}
        <p class="muted m-0 text-center">${DRAW_NOTE}</p>
        <button type="button" class="btn-outline w-full" data-start-over @click=${host.startOver}>Start a new draw</button>
        <p class="muted m-0 text-center" data-start-over-note>Links you've already shared keep working and keep showing this draw's assignments. If you start a new draw, send everyone their new link.</p>`;
}

export function renderRecipient(payload: SantaLinkPayload, makeOwnUrl: string): TemplateResult {
    return html`
        <div class="card grid grid-cols-1 gap-3 text-center" data-recipient>
            ${payload.groupName ? html`<span class="badge justify-self-center">${payload.groupName}</span>` : nothing}
            <h2 class="m-0 text-lg font-semibold focus:outline-none" tabindex="-1" data-recipient-heading>Hi ${payload.giver}! You're buying a gift for</h2>
            <p class="result-name" data-receiver>${payload.receiver}</p>
            ${payload.budget ? html`<p class="m-0">Budget: <strong>${payload.budget}</strong></p>` : nothing}
            ${payload.date ? html`<p class="m-0">Gift exchange: <strong>${formatExchangeDate(payload.date)}</strong></p>` : nothing}
            <p class="muted m-0">Keep it a secret!</p>
        </div>
        <a class="btn-outline w-full" href=${makeOwnUrl} data-make-own>Make your own Secret Santa</a>`;
}
