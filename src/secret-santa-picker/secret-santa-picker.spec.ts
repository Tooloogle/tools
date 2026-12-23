import { SecretSantaPicker } from './secret-santa-picker.js';
import { buildSantaLinkUrl, decodeSantaLink } from '../_utils/secret-santa-link.js';

const NAMES = ['Alice', 'Bruno', 'Chiara', 'Dmitri'];

async function mount(hash = ''): Promise<SecretSantaPicker> {
    window.history.replaceState(null, '', `/tools/secret-santa${hash}`);
    const el = document.createElement('secret-santa-picker');
    document.body.appendChild(el);
    await el.updateComplete;
    return el;
}

const $ = <T extends Element = HTMLElement>(el: SecretSantaPicker, selector: string) =>
    el.shadowRoot!.querySelector<T>(selector) as T;
const $$ = <T extends Element = HTMLElement>(el: SecretSantaPicker, selector: string) =>
    Array.from(el.shadowRoot!.querySelectorAll<T>(selector));
const text = (node: Element | null) => (node?.textContent ?? '').replace(/\s+/g, ' ').trim();

async function typeName(el: SecretSantaPicker, name: string) {
    const input = $<HTMLInputElement>(el, '#participant-input');
    input.value = name;
    input.dispatchEvent(new Event('input'));
    $(el, 'form').dispatchEvent(new Event('submit', { cancelable: true }));
    await el.updateComplete;
}

async function paste(el: SecretSantaPicker, data: string) {
    const event = new Event('paste', { bubbles: true, cancelable: true });
    Object.defineProperty(event, 'clipboardData', { value: { getData: () => data } });
    $(el, '#participant-input').dispatchEvent(event);
    await el.updateComplete;
    return event;
}

async function click(el: SecretSantaPicker, target: HTMLElement) {
    target.click();
    await el.updateComplete;
}

function buttonByText(el: SecretSantaPicker, label: string) {
    return $$<HTMLButtonElement>(el, 'button').find(b => text(b) === label) as HTMLButtonElement;
}

function buttonIn(row: Element, prefix: string) {
    return Array.from(row.querySelectorAll('button')).find(b => text(b).startsWith(prefix)) as HTMLButtonElement;
}

async function createDraw(el: SecretSantaPicker, withDetails = false) {
    await paste(el, NAMES.join('\n'));
    await click(el, $(el, '[data-continue]'));
    if (withDetails) {
        await click(el, buttonByText(el, 'Office Secret Santa'));
        await click(el, buttonByText(el, '£'));
        await click(el, buttonByText(el, '£20'));
        await click(el, buttonByText(el, '24 December'));
    }

    await click(el, $(el, '[data-continue]'));
    await click(el, $(el, '[data-create]'));
}

describe('secret-santa-picker web component test', () => {
    afterEach(async () => {
        document.body.innerHTML = '';
        localStorage.clear();
        window.history.replaceState(null, '', '/');
        // jsdom's Storage schedules a real setTimeout(0) per write; let it run before the worker exits.
        await new Promise(resolve => setTimeout(resolve, 0));
    });

    it('should be an instance of SecretSantaPicker', () => {
        expect(document.createElement('secret-santa-picker')).toBeInstanceOf(SecretSantaPicker);
    });

    describe('participants step', () => {
        it('shows the empty state and gates Continue until 3 participants', async () => {
            const el = await mount();
            const cont = () => $<HTMLButtonElement>(el, '[data-continue]');
            expect(text($(el, '[data-empty]'))).toContain('You need at least 3 participants');
            expect(cont().disabled).toBe(true);
            expect(text(cont())).toBe('3 more participants');

            await typeName(el, 'Alice');
            await typeName(el, 'Bruno');
            expect(text(cont())).toBe('1 more participant');
            await typeName(el, 'Chiara');
            expect(cont().disabled).toBe(false);
            expect(text(cont())).toBe('Continue');
            expect($(el, '[data-empty]')).toBeNull();
        });

        it('adds a typed name with a comma as a single chip and announces it', async () => {
            const el = await mount();
            await typeName(el, 'Smith, Jo');
            expect($$(el, '[data-chips] li > .break-all').map(text)).toEqual(['Smith, Jo']);
            expect(text($(el, '[data-live]'))).toBe('Added Smith, Jo. 1 participant.');
            expect($<HTMLInputElement>(el, '#participant-input').value).toBe('');
        });

        it('splits a pasted list into chips, dedupes and reports duplicates', async () => {
            const el = await mount();
            await typeName(el, 'Alice');
            const event = await paste(el, 'alice\nBruno, Chiara\nBRUNO');
            expect(event.defaultPrevented).toBe(true);
            expect($$(el, '[data-chips] li > .break-all').map(text)).toEqual(['Alice', 'Bruno', 'Chiara']);
            expect(text($(el, '[data-notice]'))).toBe('Already on the list: alice.');
        });

        it('lets a single pasted name through to the input', async () => {
            const el = await mount();
            const event = await paste(el, 'Alice');
            expect(event.defaultPrevented).toBe(false);
            expect($$(el, '[data-chips] li')).toHaveLength(0);
        });

        it('splits a pasted list even when its names are duplicates of each other', async () => {
            const el = await mount();
            const event = await paste(el, 'Ana, ana');
            expect(event.defaultPrevented).toBe(true);
            expect($$(el, '[data-chips] li > .break-all').map(text)).toEqual(['Ana']);
        });

        it('splits a CR-separated paste into chips', async () => {
            const el = await mount();
            await paste(el, 'Ana\rBen\rChloé');
            expect($$(el, '[data-chips] li > .break-all').map(text)).toEqual(['Ana', 'Ben', 'Chloé']);
            expect($<HTMLButtonElement>(el, '[data-continue]').disabled).toBe(false);
        });

        it('caps the list at 100 names', async () => {
            const el = await mount();
            await paste(el, Array.from({ length: 105 }, (_, i) => `Person ${i}`).join('\n'));
            expect($$(el, '[data-chips] li')).toHaveLength(100);
            expect(text($(el, '[data-notice]'))).toContain('Skipped 5 names');
        });

        it('removes chips with labelled buttons and moves focus sensibly', async () => {
            const el = await mount();
            await paste(el, 'Alice\nBruno');
            const remove = $<HTMLButtonElement>(el, '[aria-label="Remove Alice"]');
            expect(remove).toBeTruthy();
            await click(el, remove);
            expect($$(el, '[data-chips] li')).toHaveLength(1);
            expect(text($(el, '[data-live]'))).toBe('Removed Alice. 1 participant.');
            expect(el.shadowRoot!.activeElement?.getAttribute('aria-label')).toBe('Remove Bruno');

            await click(el, $(el, '[aria-label="Remove Bruno"]'));
            expect(el.shadowRoot!.activeElement?.id).toBe('participant-input');
        });

        it('labels the input, the add button and the chip list', async () => {
            const el = await mount();
            await paste(el, 'Alice\nBruno');
            expect(text($(el, 'label[for="participant-input"]'))).toBe('Add a participant');
            expect($(el, 'button[type="submit"]').getAttribute('aria-label')).toBe('Add participant');
            expect($(el, '[data-chips]').getAttribute('aria-label')).toBe('Participants (2)');
            expect($(el, '[data-live]').getAttribute('aria-live')).toBe('polite');
            expect(text($(el, '[data-step]'))).toContain('Free · No sign-up · No email');
        });
    });

    describe('steps', () => {
        it('moves between steps, focuses the heading and announces the step', async () => {
            const el = await mount();
            await paste(el, NAMES.join('\n'));
            await click(el, $(el, '[data-continue]'));
            expect($(el, '[data-step]').dataset.step).toBe('details');
            expect(el.shadowRoot!.activeElement).toBe($(el, '[data-step-heading]'));
            expect(text($(el, '[data-live]'))).toBe('Step 2 of 3: Add the details');

            await click(el, $(el, '[aria-label="Back to Who\'s taking part?"]'));
            expect($(el, '[data-step]').dataset.step).toBe('participants');
            expect($$(el, '[data-chips] li')).toHaveLength(4);
        });

        it('marks quick-pick choices with aria-pressed and remembers the currency', async () => {
            const el = await mount();
            await paste(el, NAMES.join('\n'));
            await click(el, $(el, '[data-continue]'));
            await click(el, buttonByText(el, '€'));
            expect(buttonByText(el, '€').getAttribute('aria-pressed')).toBe('true');
            expect(buttonByText(el, '€20')).toBeTruthy();
            expect(localStorage.getItem('t-secret-santa-currency')).toBe('€');

            await click(el, buttonByText(el, 'Other'));
            const custom = $<HTMLInputElement>(el, '[data-custom-budget]');
            custom.value = 'Something handmade';
            custom.dispatchEvent(new Event('input'));
            await click(el, $(el, '[data-continue]'));
            expect(text($(el, '[data-detail-lines]'))).toContain('Budget: Something handmade');
        });

        it('shows the count and details on the final step', async () => {
            const el = await mount();
            await paste(el, NAMES.join('\n'));
            await click(el, $(el, '[data-continue]'));
            await click(el, buttonByText(el, 'Office Secret Santa'));
            await click(el, buttonByText(el, '£'));
            await click(el, buttonByText(el, '£20'));
            await click(el, $(el, '[data-continue]'));
            expect(text($(el, '[data-participant-count]'))).toBe('4 participants');
            expect($$(el, '[data-detail-lines] li').map(text)).toEqual(['Group: Office Secret Santa', 'Budget: £20']);
            expect(text($(el, '[data-create]'))).toBe('Create my Secret Santa');
        });

        it('limits the privacy claim to the draw and discloses what sharing apps receive', async () => {
            const disclosure = 'hands that person\'s whole link, result included, to WhatsApp, your email app or your messaging app as soon as it opens, before you press send';
            const el = await mount();
            const firstStep = text($(el, '[data-step]'));
            expect(firstStep).toContain('The draw runs in your browser and no server receives it.');
            expect(firstStep).toContain(disclosure);
            expect(firstStep).not.toContain('nothing is sent to a server');

            await createDraw(el);
            expect(text($(el, '[data-sharing-note]'))).toContain(disclosure);
            expect(text($(el, '[data-step]'))).not.toMatch(/which browsers don't send to any server|nothing is sent to a server/);
        });
    });

    describe('personal links', () => {
        it('never shows who draws whom in the organiser view', async () => {
            const el = await mount();
            await createDraw(el, true);
            const rows = $$(el, '[data-invite-row]');
            expect(rows).toHaveLength(4);
            rows.forEach((row, i) => {
                const others = NAMES.filter((_, j) => j !== i);
                others.forEach(name => expect(text(row)).not.toContain(name));
            });

            for (const row of rows) {
                await click(el, buttonIn(row, 'See the message'));
            }

            const view = text($(el, '[data-invite-list]'));
            expect(view).not.toMatch(/buying a gift for (Alice|Bruno|Chiara|Dmitri)/);
            expect(text($(el, '[data-step]'))).toContain("Pairings aren't shown to the organiser");
        });

        it('builds one valid personal link per person with the details', async () => {
            const el = await mount();
            await createDraw(el, true);
            const receivers = new Set<string>();
            for (const [i, row] of $$(el, '[data-invite-row]').entries()) {
                const whatsapp = row.querySelector<HTMLAnchorElement>('a[href^="https://wa.me/?text="]')!;
                const message = decodeURIComponent(whatsapp.href.split('?text=')[1]);
                expect(message).toContain(`Hi ${NAMES[i]}!`);
                expect(message).toContain('Office Secret Santa');
                expect(message).toContain('Budget: £20');
                expect(message).toContain('Gift exchange:');
                const link = message.split('\n').pop()!;
                expect(link.startsWith('http://localhost/tools/secret-santa#ss1.')).toBe(true);
                const payload = decodeSantaLink(link.slice(link.indexOf('#')))!;
                expect(payload).toMatchObject({ giver: NAMES[i], groupName: 'Office Secret Santa', budget: '£20' });
                expect(payload.date).toMatch(/^\d{4}-12-24$/);
                expect(payload.receiver).not.toBe(NAMES[i]);
                receivers.add(payload.receiver);
                expect(row.querySelector('a[href^="mailto:?subject="]')).toBeTruthy();
                expect(row.querySelector('a[href^="sms:?&body="]')).toBeTruthy();
            }

            expect([...receivers].sort()).toEqual([...NAMES].sort());
        });

        it('previews and copies the message and tracks who was invited', async () => {
            const copied: string[] = [];
            const writeText = async (value: string) => { copied.push(value); };
            Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
            const el = await mount();
            await createDraw(el);
            const row = $$(el, '[data-invite-row]')[0];
            const preview = buttonIn(row, 'See the message');
            expect(preview.getAttribute('aria-expanded')).toBe('false');
            await click(el, preview);
            expect(preview.getAttribute('aria-expanded')).toBe('true');
            expect($<HTMLTextAreaElement>(el, '[data-preview]').value).toContain('Hi Alice!');

            await click(el, buttonIn(row, 'Copy'));
            await Promise.resolve();
            await el.updateComplete;
            expect(copied).toEqual([expect.stringContaining('Hi Alice!')]);
            expect(text($(el, '[data-sent-count]'))).toBe('Invited 1 of 4');
            expect(text($(el, '[data-live]'))).toBe('Message for Alice copied.');
            delete (navigator as { clipboard?: unknown }).clipboard;
        });

        it.each([
            ['the Clipboard API is missing', undefined],
            ['writeText rejects', { writeText: () => Promise.reject(new Error('denied')) }],
        ])('does not count a person as invited when %s', async (_label, clipboard) => {
            Object.defineProperty(navigator, 'clipboard', { value: clipboard, configurable: true });
            const el = await mount();
            await createDraw(el);
            const row = $$(el, '[data-invite-row]')[0];
            await click(el, buttonIn(row, 'Copy'));
            await new Promise(resolve => setTimeout(resolve, 0));
            await el.updateComplete;
            expect(text($(el, '[data-sent-count]'))).toBe('Invited 0 of 4');
            const box = $<HTMLTextAreaElement>(el, '[data-preview]');
            expect(box.value).toContain('Hi Alice!');
            expect(box.readOnly).toBe(true);
            expect(text($(el, `label[for="${box.id}"]`))).toBe('Message for Alice');
            expect(el.shadowRoot!.activeElement).toBe(box);
            expect([box.selectionStart, box.selectionEnd]).toEqual([0, box.value.length]);
            delete (navigator as { clipboard?: unknown }).clipboard;
        });

        it.each([
            ['succeeds', (resolve: () => void) => resolve()],
            ['fails', (_resolve: () => void, reject: () => void) => reject()],
        ])('ignores a copy that %s after a new draw has started', async (_label, finish) => {
            let settle: { resolve: () => void; reject: () => void } = { resolve: () => undefined, reject: () => undefined };
            const writeText = () => new Promise<void>((resolve, reject) => { settle = { resolve, reject: () => reject(new Error('denied')) }; });
            Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
            const el = await mount();
            await createDraw(el);
            const copying = el.onCopyClick({ currentTarget: buttonIn($$(el, '[data-invite-row]')[0], 'Copy') } as unknown as Event);
            await click(el, $(el, '[data-start-over]'));
            await click(el, $(el, '[data-continue]'));
            await click(el, $(el, '[data-continue]'));
            await click(el, $(el, '[data-create]'));
            finish(settle.resolve, settle.reject);
            await copying;
            await el.updateComplete;
            expect(text($(el, '[data-sent-count]'))).toBe('Invited 0 of 4');
            expect($(el, '[data-preview]')).toBeNull();
            expect(text($$(el, '[data-invite-row]')[0])).not.toContain('Copied');
            delete (navigator as { clipboard?: unknown }).clipboard;
        });

        it('warns that shared links keep the old assignments after a new draw', async () => {
            const el = await mount();
            await createDraw(el);
            const note = text($(el, '[data-start-over-note]'));
            expect(note).toContain('keep working');
            expect(note).toContain("this draw's assignments");
        });

        it('starts over with the same names', async () => {
            const el = await mount();
            await createDraw(el);
            await click(el, $(el, '[data-start-over]'));
            expect($(el, '[data-step]').dataset.step).toBe('participants');
            expect($$(el, '[data-chips] li')).toHaveLength(4);
        });
    });

    describe('pass the phone', () => {
        it('reveals one result at a time and hides it again', async () => {
            const el = await mount();
            await createDraw(el);
            await click(el, $(el, '[data-mode="phone"]'));
            expect($(el, '[data-invite-list]')).toBeNull();

            const nameButton = (name: string) => $$<HTMLButtonElement>(el, '[data-phone-list] button').find(b => text(b).includes(name))!;
            await click(el, nameButton('Bruno'));
            expect(text($(el, '[data-phone-heading]'))).toBe('Pass the phone to Bruno');
            expect($(el, '[data-phone-result]')).toBeNull();
            expect(el.shadowRoot!.activeElement).toBe($(el, '[data-phone-heading]'));

            await click(el, $(el, '[data-phone-reveal]'));
            const receiver = text($(el, '.result-name'));
            expect(NAMES).toContain(receiver);
            expect(receiver).not.toBe('Bruno');

            await click(el, $(el, '[data-phone-hide]'));
            expect($(el, '[data-phone-result]')).toBeNull();
            expect(text(nameButton('Bruno'))).toContain('Seen');
            expect(text($(el, '[data-live]'))).toBe('Result hidden. Pass the phone to the next person.');

            for (const name of NAMES.filter(n => n !== 'Bruno')) {
                await click(el, nameButton(name));
                await click(el, $(el, '[data-phone-reveal]'));
                await click(el, $(el, '[data-phone-hide]'));
            }

            expect(text($(el, '[data-phone-heading]'))).toBe('Everyone has seen their result');
        });

        it('keeps who has seen their result across mode switches until a new draw', async () => {
            const el = await mount();
            await createDraw(el);
            const nameButton = (name: string) => $$<HTMLButtonElement>(el, '[data-phone-list] button').find(b => text(b).includes(name))!;
            await click(el, $(el, '[data-mode="phone"]'));
            await click(el, nameButton('Bruno'));
            await click(el, $(el, '[data-phone-reveal]'));
            await click(el, $(el, '[data-phone-hide]'));
            await click(el, nameButton('Chiara'));
            await click(el, $(el, '[data-phone-reveal]'));

            await click(el, $(el, '[data-mode="phone"]'));
            expect($(el, '[data-phone-result]')).toBeNull();
            expect(text(nameButton('Bruno'))).toContain('Seen');

            await click(el, $(el, '[data-mode="links"]'));
            await click(el, $(el, '[data-mode="phone"]'));
            expect($(el, '[data-phone-result]')).toBeNull();
            expect(text(nameButton('Bruno'))).toContain('Seen');

            await click(el, $(el, '[data-start-over]'));
            await click(el, $(el, '[data-continue]'));
            await click(el, $(el, '[data-continue]'));
            await click(el, $(el, '[data-create]'));
            await click(el, $(el, '[data-mode="phone"]'));
            expect(text(nameButton('Bruno'))).not.toContain('Seen');
        });
    });

    describe('recipient view', () => {
        it('shows only the result from a valid personal link', async () => {
            const url = buildSantaLinkUrl('http://localhost/tools/secret-santa', {
                giver: 'Alice', receiver: 'Bruno', groupName: 'Friendsmas', budget: '£20', date: '2026-12-24',
            });
            const el = await mount(url.slice(url.indexOf('#')));
            expect($(el, '[data-step]').dataset.step).toBe('recipient');
            expect(text($(el, '[data-recipient]'))).toContain("Hi Alice! You're buying a gift for");
            expect(text($(el, '[data-receiver]'))).toBe('Bruno');
            expect(text($(el, '[data-recipient]'))).toContain('Friendsmas');
            expect(text($(el, '[data-recipient]'))).toContain('Budget: £20');
            expect(text($(el, '[data-recipient]'))).toMatch(/24 December 2026|December 24, 2026/);
            expect($<HTMLAnchorElement>(el, '[data-make-own]').href).toBe('http://localhost/tools/secret-santa');
            expect($(el, '#participant-input')).toBeNull();
        });

        it.each([
            ['invalid', '#ss1.%%%'],
            ['tampered', `${buildSantaLinkUrl('', { giver: 'Alice', receiver: 'Bruno' }).slice(0, -3)}x`],
            ['unrelated', '#section-2'],
        ])('falls back to the normal tool for a %s fragment', async (_label, hash) => {
            const el = await mount(hash);
            expect($(el, '[data-step]').dataset.step).toBe('participants');
            expect($(el, '[data-recipient]')).toBeNull();
        });

        it('switches to the recipient view when the hash changes', async () => {
            const el = await mount();
            const url = buildSantaLinkUrl('http://localhost/tools/secret-santa', { giver: 'Alice', receiver: 'Bruno' });
            window.history.replaceState(null, '', url);
            window.dispatchEvent(new HashChangeEvent('hashchange'));
            await el.updateComplete;
            expect(text($(el, '[data-receiver]'))).toBe('Bruno');
            expect(el.shadowRoot!.activeElement).toBe($(el, '[data-recipient-heading]'));
            expect(text($(el, '[data-live]'))).toBe('Secret Santa result for Alice');
        });

        it('focuses and announces the current step when leaving the recipient view', async () => {
            const url = buildSantaLinkUrl('http://localhost/tools/secret-santa', { giver: 'Alice', receiver: 'Bruno' });
            const el = await mount(url.slice(url.indexOf('#')));
            $(el, '[data-make-own]').focus();
            window.history.replaceState(null, '', '/tools/secret-santa');
            window.dispatchEvent(new HashChangeEvent('hashchange'));
            await el.updateComplete;
            expect($(el, '[data-step]').dataset.step).toBe('participants');
            expect(el.shadowRoot!.activeElement).toBe($(el, '[data-step-heading]'));
            expect(text($(el, '[data-live]'))).toBe("Step 1 of 3: Who's taking part?");
        });
    });
});
