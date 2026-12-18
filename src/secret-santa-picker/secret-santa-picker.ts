import { html } from 'lit';
import { customElement, state } from 'lit/decorators.js';
import { WebComponentBase } from '../_web-component/WebComponentBase.js';
import secretSantaPickerStyles from './secret-santa-picker.css.js';
import { drawSecretSanta, parseNames, SantaPair } from '../_utils/secret-santa.js';
import { buildWhatsAppUrl } from '../_utils/messaging-links.js';

@customElement('secret-santa-picker')
export class SecretSantaPicker extends WebComponentBase {
    static override styles = [WebComponentBase.styles, secretSantaPickerStyles];

    @state() private input = '';
    @state() private pairs: SantaPair[] = [];
    @state() private revealed = new Set<string>();
    @state() private error = '';

    private onInput(e: Event) {
        this.input = (e.target as HTMLTextAreaElement).value;
    }

    private draw() {
        this.error = '';
        this.revealed = new Set();
        try {
            this.pairs = drawSecretSanta(parseNames(this.input));
        } catch (err) {
            this.pairs = [];
            this.error = (err as Error).message;
        }
    }

    private reset() {
        this.input = '';
        this.pairs = [];
        this.revealed = new Set();
        this.error = '';
    }

    private toggle(giver: string) {
        const next = new Set(this.revealed);
        if (!next.delete(giver)) {
            next.add(giver);
        }

        this.revealed = next;
    }

    private shareUrl(pair: SantaPair) {
        return buildWhatsAppUrl(
            "",
            `Hi ${pair.giver}! You are the Secret Santa for ${pair.receiver} \u{1F385}\u{1F381} Keep it a secret!`,
        );
    }

    override render() {
        return html`
            <div class="grid grid-cols-1 gap-4 text-gray-900 dark:text-gray-100">
                <label class="block">
                    <span>Participants (one per line or comma separated, minimum 3)</span>
                    <textarea
                        class="form-textarea"
                        rows="6"
                        placeholder="Chris&#10;Maria&#10;David&#10;Sophia"
                        .value=${this.input}
                        @input=${this.onInput}></textarea>
                </label>
                ${this.error ? html`<p role="alert" class="text-red-700 dark:text-red-300">${this.error}</p>` : ''}
                <div class="flex flex-wrap items-center justify-end gap-2">
                    <button type="button" class="btn btn-green" @click=${this.draw}>${this.pairs.length ? 'Draw again' : 'Draw names'}</button>
                    <button type="button" class="btn btn-red" @click=${this.reset}>Reset</button>
                </div>
                ${this.pairs.length ? html`
                    <ul class="grid gap-2" data-results>
                        ${this.pairs.map(pair => html`
                            <li class="card flex flex-wrap items-center justify-between gap-2">
                                <span>
                                    <strong>${pair.giver}</strong> gives to
                                    <strong>${this.revealed.has(pair.giver) ? pair.receiver : '•••••'}</strong>
                                </span>
                                <span class="flex gap-2">
                                    <button type="button" class="btn btn-blue btn-sm" @click=${() => this.toggle(pair.giver)}>
                                        ${this.revealed.has(pair.giver) ? 'Hide' : 'Reveal'}
                                    </button>
                                    <a class="btn btn-green btn-sm" href=${this.shareUrl(pair)} target="_blank" rel="noopener noreferrer">Share on WhatsApp</a>
                                </span>
                            </li>`)}
                    </ul>` : ''}
            </div>`;
    }
}

declare global {
    interface HTMLElementTagNameMap {
        'secret-santa-picker': SecretSantaPicker;
    }
}
