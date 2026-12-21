import { html, PropertyValues } from 'lit';
import { customElement, state } from 'lit/decorators.js';
import { WebComponentBase } from '../_web-component/WebComponentBase.js';
import secretSantaPickerStyles from './secret-santa-picker.css.js';
import { drawSecretSanta, SantaPair } from '../_utils/secret-santa.js';
import { buildSantaLinkUrl, readSantaLinkFromLocation, SantaLinkPayload, SANTA_LINK_MAX_FIELD_LENGTH } from '../_utils/secret-santa-link.js';
import { PersistedChoice } from '../_utils/persisted-choice.js';
import { isBrowser } from '../_utils/DomUtils.js';
import {
    addParticipants, buildInviteMessage, Currency, CURRENCIES, defaultCurrency, describeAddResult, formatBudget, InviteDetails, isNameList,
} from '../_utils/secret-santa-invite.js';
import {
    ChoiceField, OTHER_BUDGET, plural, renderDetails, renderFinal, renderParticipants, Step, STEP_TITLES, STEPS,
} from './secret-santa-picker-steps.js';
import { copyText, dataIndex, InviteMode, pageUrl, renderInvite, renderRecipient } from './secret-santa-picker-share.js';

const STEP_RENDERERS = { participants: renderParticipants, details: renderDetails, final: renderFinal, invite: renderInvite };

/**
 * Secret Santa organiser. The draw runs in the browser; each result travels only in that person's
 * link fragment, and the organiser's list never renders who draws whom. State is public for the templates.
 */
@customElement('secret-santa-picker')
export class SecretSantaPicker extends WebComponentBase {
    static override styles = [WebComponentBase.styles, secretSantaPickerStyles];

    private readonly currencyChoice = new PersistedChoice<Currency>(
        't-secret-santa-currency',
        CURRENCIES,
        defaultCurrency(typeof navigator === 'undefined' ? '' : navigator.language),
    );

    @state() step: Step = 'participants';
    @state() names: string[] = [];
    @state() draft = '';
    @state() notice = '';
    @state() announcement = '';
    @state() error = '';

    @state() groupName = '';
    @state() budgetChoice = '';
    @state() customBudget = '';
    @state() currency: Currency = this.currencyChoice.get();
    @state() date = '';

    @state() mode: InviteMode = 'links';
    @state() links = new Map<string, string>();
    @state() sent = new Set<string>();
    @state() previewFor: string | null = null;
    @state() copiedFor: string | null = null;

    @state() phoneGiver: string | null = null;
    @state() phoneRevealed = false;
    @state() phoneSeen = new Set<string>();

    @state() recipient: SantaLinkPayload | null = null;

    // Only read by pass-the-phone mode, one giver at a time.
    private pairs: SantaPair[] = [];
    private pendingFocus: string | null = null;

    override connectedCallback() {
        super.connectedCallback();
        this.recipient = readSantaLinkFromLocation();
        if (isBrowser()) {
            window.addEventListener('hashchange', this.onHashChange);
        }
    }

    override disconnectedCallback() {
        super.disconnectedCallback();
        if (isBrowser()) {
            window.removeEventListener('hashchange', this.onHashChange);
        }
    }

    protected override updated(changed: PropertyValues) {
        super.updated(changed);
        if (this.pendingFocus) {
            const target = this.renderRoot.querySelector<HTMLElement>(this.pendingFocus);
            this.pendingFocus = null;
            target?.focus();
        }
    }

    get details(): InviteDetails {
        const budget = this.budgetChoice === OTHER_BUDGET ? this.customBudget : this.budgetChoice;
        return {
            groupName: this.groupName.trim().slice(0, SANTA_LINK_MAX_FIELD_LENGTH) || undefined,
            budget: formatBudget(budget, this.currency) || undefined,
            date: this.date || undefined,
        };
    }

    message(giver: string): string {
        return buildInviteMessage(giver, this.links.get(giver) ?? '', this.details);
    }

    receiverFor(giver: string): string {
        return this.pairs.find(pair => pair.giver === giver)?.receiver ?? '';
    }

    private onHashChange = () => {
        const leaving = this.recipient !== null;
        this.recipient = readSantaLinkFromLocation();
        if (leaving && !this.recipient) {
            this.goTo(this.step);
        }
    };

    private goTo(step: Step) {
        this.step = step;
        this.error = '';
        this.notice = '';
        this.pendingFocus = '[data-step-heading]';
        const index = STEPS.indexOf(step);
        this.announcement = index === -1 ? STEP_TITLES[step] : `Step ${index + 1} of ${STEPS.length}: ${STEP_TITLES[step]}`;
    }

    onContinue = () => this.goTo(STEPS[STEPS.indexOf(this.step) + 1]);
    onBack = () => this.goTo(STEPS[STEPS.indexOf(this.step) - 1]);

    private addNames(text: string, split: boolean) {
        const result = addParticipants(this.names, text, split);
        this.names = result.names;
        ({ notice: this.notice, announcement: this.announcement } = describeAddResult(result));
        if (result.added.length || result.duplicates.length) {
            this.draft = '';
        }
    }

    onDraftInput = (e: Event) => {
        this.draft = (e.target as HTMLInputElement).value;
    };

    onSubmitName = (e: Event) => {
        e.preventDefault();
        if (this.draft.trim()) {
            this.addNames(this.draft, false);
        }

        this.pendingFocus = '#participant-input';
    };

    onPaste = (e: ClipboardEvent) => {
        const text = e.clipboardData?.getData('text') ?? '';
        if (isNameList(text)) {
            e.preventDefault();
            this.addNames(text, true);
        }
    };

    onRemoveClick = (e: Event) => {
        const index = Number((e.currentTarget as HTMLElement).dataset.removeIndex);
        const name = this.names[index];
        this.names = this.names.filter((_, i) => i !== index);
        this.notice = '';
        this.announcement = `Removed ${name}. ${plural(this.names.length, 'participant')}.`;
        const next = Math.min(index, this.names.length - 1);
        this.pendingFocus = next >= 0 ? `[data-remove-index="${next}"]` : '#participant-input';
    };

    onChoice = (e: Event) => {
        const { field, value = '' } = (e.currentTarget as HTMLElement).dataset as { field: ChoiceField; value?: string };
        if (field === 'group') {
            this.groupName = value;
        } else if (field === 'currency') {
            this.currency = value as Currency;
            this.currencyChoice.set(this.currency);
        } else if (field === 'budget') {
            this.budgetChoice = value;
        } else {
            this.date = this.date === value ? '' : value;
        }
    };

    onGroupInput = (e: Event) => {
        this.groupName = (e.target as HTMLInputElement).value;
    };

    onCustomBudgetInput = (e: Event) => {
        this.customBudget = (e.target as HTMLInputElement).value;
    };

    onDateInput = (e: Event) => {
        this.date = (e.target as HTMLInputElement).value;
    };

    create = () => {
        try {
            this.pairs = drawSecretSanta(this.names);
        } catch (err) {
            this.error = (err as Error).message;
            return;
        }

        const details = this.details;
        const base = pageUrl();
        this.links = new Map(this.pairs.map(pair => [pair.giver, buildSantaLinkUrl(base, { ...pair, ...details })]));
        this.sent = new Set();
        this.previewFor = null;
        this.copiedFor = null;
        this.mode = 'links';
        this.resetPhone();
        this.goTo('invite');
    };

    startOver = () => {
        this.pairs = [];
        this.links = new Map();
        this.resetPhone();
        this.goTo('participants');
    };

    private markSent(giver: string) {
        if (!this.sent.has(giver)) {
            this.sent = new Set(this.sent).add(giver);
        }
    }

    onShareClick = (e: Event) => this.markSent(this.names[dataIndex(e)]);

    onCopyClick = async (e: Event) => {
        const giver = this.names[dataIndex(e)];
        const draw = this.links;
        const copied = await copyText(this.message(giver));
        if (draw !== this.links) {
            return; // A new draw started while copying; that message belonged to the old one.
        }

        if (copied) {
            this.markSent(giver);
            this.copiedFor = giver;
            this.announcement = `Message for ${giver} copied.`;
        } else {
            this.copiedFor = null;
            this.previewFor = giver;
            this.announcement = `Couldn't copy automatically. The message for ${giver} is shown so you can copy it.`;
        }
    };

    onPreviewClick = (e: Event) => {
        const giver = this.names[dataIndex(e)];
        this.previewFor = this.previewFor === giver ? null : giver;
    };

    onModeClick = (e: Event) => {
        this.mode = (e.currentTarget as HTMLElement).dataset.mode as InviteMode;
        this.phoneGiver = null;
        this.phoneRevealed = false;
        this.announcement = this.mode === 'links' ? 'Personal links' : 'Pass the phone';
    };

    private resetPhone() {
        this.phoneGiver = null;
        this.phoneRevealed = false;
        this.phoneSeen = new Set();
    }

    private choosePhoneGiver(giver: string | null) {
        this.phoneGiver = giver;
        this.phoneRevealed = false;
        this.pendingFocus = '[data-phone-heading]';
    }

    onPhonePick = (e: Event) => this.choosePhoneGiver(this.names[dataIndex(e)]);
    onPhoneCancel = () => this.choosePhoneGiver(null);

    revealPhone = () => {
        this.phoneRevealed = true;
        this.pendingFocus = '[data-phone-heading]';
    };

    hidePhone = () => {
        if (this.phoneGiver) {
            this.phoneSeen = new Set(this.phoneSeen).add(this.phoneGiver);
        }

        this.choosePhoneGiver(null);
        this.announcement = 'Result hidden. Pass the phone to the next person.';
    };

    override render() {
        const content = this.recipient ? renderRecipient(this.recipient, pageUrl()) : STEP_RENDERERS[this.step](this);
        return html`
            <div class="mx-auto grid max-w-xl grid-cols-1 gap-4 text-gray-900 dark:text-gray-100" data-step=${this.recipient ? 'recipient' : this.step}>
                ${content}
                <p class="sr-only" role="status" aria-live="polite" data-live>${this.announcement}</p>
            </div>`;
    }
}

declare global {
    interface HTMLElementTagNameMap {
        'secret-santa-picker': SecretSantaPicker;
    }
}
