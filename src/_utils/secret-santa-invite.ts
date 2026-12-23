import { parseNames } from './secret-santa.js';
import { SANTA_LINK_MAX_FIELD_LENGTH, SantaLinkPayload } from './secret-santa-link.js';

export const MIN_PARTICIPANTS = 3;
export const MAX_PARTICIPANTS = 100;

export interface AddParticipantsResult {
    names: string[];
    added: string[];
    duplicates: string[];
    /** Names skipped because the list is full or the name is longer than a link field allows. */
    rejected: string[];
}

/**
 * Adds names to the participant list. A typed entry is one name, even if it
 * contains a comma ("Smith, Jo"); a pasted list is split on new lines and commas.
 * Duplicates are matched case-insensitively against the list and each other.
 */
export function addParticipants(existing: readonly string[], input: string, split: boolean): AddParticipantsResult {
    // parseNames splits on LF and commas only; old Mac and Windows clipboards use CR / CRLF.
    const candidates = split ? parseNames(input.replace(/\r\n?/g, '\n')) : [input.trim()].filter(Boolean);
    const seen = new Set(existing.map(name => name.toLowerCase()));
    const result: AddParticipantsResult = { names: [...existing], added: [], duplicates: [], rejected: [] };

    for (const name of candidates) {
        const key = name.toLowerCase();
        if (seen.has(key)) {
            result.duplicates.push(name);
        } else if (name.length > SANTA_LINK_MAX_FIELD_LENGTH || result.names.length >= MAX_PARTICIPANTS) {
            result.rejected.push(name);
        } else {
            seen.add(key);
            result.names.push(name);
            result.added.push(name);
        }
    }

    return result;
}

function plural(count: number, word: string) {
    return `${count} ${word}${count === 1 ? '' : 's'}`;
}

/** Visible notice (duplicates/skips) and screen-reader announcement for an add. */
export function describeAddResult(result: AddParticipantsResult): { notice: string; announcement: string } {
    const notices: string[] = [];
    if (result.duplicates.length) {
        notices.push(`Already on the list: ${result.duplicates.join(', ')}.`);
    }

    if (result.rejected.length) {
        notices.push(`Skipped ${plural(result.rejected.length, 'name')}: the limit is ${MAX_PARTICIPANTS} participants of up to ${SANTA_LINK_MAX_FIELD_LENGTH} characters each.`);
    }

    const notice = notices.join(' ');
    const added = result.added.length === 1 ? `Added ${result.added[0]}.` : `Added ${plural(result.added.length, 'name')}.`;
    const announcement = [result.added.length ? added : '', notice, `${plural(result.names.length, 'participant')}.`].filter(Boolean).join(' ');
    return { notice, announcement };
}

/** True when pasted text holds more than one entry, so it should become several chips. Duplicates still count. */
export function isNameList(text: string): boolean {
    return text.split(/[\n\r,]+/).filter(part => part.trim()).length > 1;
}

export function initials(name: string): string {
    const words = name.trim().split(/\s+/).filter(Boolean);
    const letters = words.length > 1 ? [words[0], words[words.length - 1]] : words;
    return letters.map(word => Array.from(word)[0] ?? '').join('').toUpperCase();
}

/** Stable hue (0-359) for a name, so a person keeps their avatar colour. */
export function avatarHue(name: string): number {
    let hash = 0;
    for (const char of name.toLowerCase()) {
        hash = (hash * 31 + (char.codePointAt(0) ?? 0)) >>> 0;
    }

    return hash % 360;
}

export const CURRENCIES = ['£', '$', '€', '₹'] as const;
export type Currency = typeof CURRENCIES[number];

const EURO_LANGUAGES = new Set(['de', 'fr', 'es', 'it', 'nl', 'pt', 'fi', 'el', 'sk', 'sl', 'et', 'lv', 'lt', 'mt', 'ga', 'hr']);
const REGION_CURRENCIES: Record<string, Currency> = { gb: '£', uk: '£', in: '₹', us: '$', ca: '$', au: '$', ie: '€', at: '€', be: '€' };

/** A sensible first currency for a locale; the user can switch and the choice is remembered. */
export function defaultCurrency(locale = ''): Currency {
    const [language, region = ''] = locale.toLowerCase().split(/[-_]/);
    return REGION_CURRENCIES[region] ?? (EURO_LANGUAGES.has(language) ? '€' : '$');
}

/** Budget text for the result and share message, or '' for "no limit". */
export function formatBudget(amount: string, currency: Currency): string {
    const value = amount.trim();
    if (!value) {
        return '';
    }

    return /^\d+(\.\d{1,2})?$/.test(value) ? `${currency}${value}` : value.slice(0, SANTA_LINK_MAX_FIELD_LENGTH);
}

/** Formats an ISO `YYYY-MM-DD` exchange date for display; other text is returned unchanged. */
export function formatExchangeDate(value: string | undefined, locale?: string): string {
    if (!value) {
        return '';
    }

    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
    if (!match) {
        return value;
    }

    const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
    if (Number.isNaN(date.getTime()) || date.getUTCDate() !== Number(match[3])) {
        return value;
    }

    return new Intl.DateTimeFormat(locale, { weekday: 'short', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(date);
}

/** ISO date of the next `month` (1-12) / `day` on or after `now` (local calendar). */
export function nextIsoDate(month: number, day: number, now: Date = new Date()): string {
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    let year = now.getFullYear();
    if (new Date(year, month - 1, day) < today) {
        year++;
    }

    return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

export type InviteDetails = Pick<SantaLinkPayload, 'groupName' | 'budget' | 'date'>;

/** Detail lines shared by the result card and the share message. */
export function describeDetails(details: InviteDetails, locale?: string): string[] {
    const lines: string[] = [];
    if (details.groupName) {
        lines.push(`Group: ${details.groupName}`);
    }

    if (details.budget) {
        lines.push(`Budget: ${details.budget}`);
    }

    if (details.date) {
        lines.push(`Gift exchange: ${formatExchangeDate(details.date, locale)}`);
    }

    return lines;
}

/**
 * Invite text for one person. It never names the receiver: the organiser can
 * read this preview, so the assignment lives only inside the link.
 */
export function buildInviteMessage(giver: string, url: string, details: InviteDetails, locale?: string): string {
    const group = details.groupName ? ` for ${details.groupName}` : '';
    return [
        `Hi ${giver}! \u{1F385} The Secret Santa draw${group} is ready.`,
        ...describeDetails({ ...details, groupName: undefined }, locale),
        `Open your private link to see who you're buying a gift for (keep it to yourself!):`,
        url,
    ].join('\n');
}

export function buildEmailUrl(subject: string, body: string): string {
    return `mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

export function buildSmsUrl(body: string): string {
    // `?&body=` is understood by both iOS and Android messaging apps.
    return `sms:?&body=${encodeURIComponent(body)}`;
}
