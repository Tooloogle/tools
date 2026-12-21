import { isBrowser } from './DomUtils.js';

/**
 * Personal Secret Santa links carry one assignment in the URL fragment, which
 * browsers never send to a server. The payload is base64url-encoded so it isn't
 * readable at a glance, but it is NOT encrypted: anyone holding the link can
 * decode it, and the organiser's browser performed the draw.
 */
export interface SantaLinkPayload {
    giver: string;
    receiver: string;
    groupName?: string;
    budget?: string;
    date?: string;
}

export const SANTA_LINK_VERSION = 1;
export const SANTA_LINK_MAX_FIELD_LENGTH = 100;
const PREFIX = `ss${SANTA_LINK_VERSION}.`;
const MAX_FRAGMENT_LENGTH = 2048;
const FIELDS = ['giver', 'receiver', 'groupName', 'budget', 'date'] as const;

function toBase64Url(text: string): string {
    // encodeURIComponent yields UTF-8 percent-escapes; turn them into bytes for btoa.
    const binary = encodeURIComponent(text).replace(/%([0-9A-F]{2})/g, (_, hex: string) => String.fromCharCode(parseInt(hex, 16)));
    return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(encoded: string): string {
    const binary = atob(encoded.replace(/-/g, '+').replace(/_/g, '/'));
    const escaped = Array.from(binary, c => `%${c.charCodeAt(0).toString(16).padStart(2, '0')}`).join('');
    // Throws URIError on invalid UTF-8; callers catch.
    return decodeURIComponent(escaped);
}

function cleanField(value: string | undefined): string {
    // Lone surrogates would make encodeURIComponent throw; replace them with U+FFFD.
    return (value ?? '').trim().replace(/[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/g, '\uFFFD');
}

/**
 * Encodes one assignment as a URL fragment (without the leading `#`).
 * Throws RangeError when giver/receiver are empty or a field is too long.
 */
export function encodeSantaLink(payload: SantaLinkPayload): string {
    const values = FIELDS.map(field => cleanField(payload[field]));
    if (!values[0] || !values[1]) {
        throw new RangeError('Giver and receiver are required.');
    }

    if (values.some(v => v.length > SANTA_LINK_MAX_FIELD_LENGTH)) {
        throw new RangeError(`Each field must be at most ${SANTA_LINK_MAX_FIELD_LENGTH} characters.`);
    }

    while (values.length > 2 && !values[values.length - 1]) {
        values.pop();
    }

    const fragment = PREFIX + toBase64Url(JSON.stringify(values));
    // Escaped characters (e.g. control characters become \u0000) can expand past what the decoder accepts.
    if (fragment.length > MAX_FRAGMENT_LENGTH) {
        throw new RangeError(`The link would exceed ${MAX_FRAGMENT_LENGTH} characters.`);
    }

    return fragment;
}

function toPayload(values: unknown): SantaLinkPayload | null {
    const valid = Array.isArray(values)
        && values.length >= 2
        && values.length <= FIELDS.length
        && values.every(v => typeof v === 'string' && v.length <= SANTA_LINK_MAX_FIELD_LENGTH);
    if (!valid || !values[0].trim() || !values[1].trim()) {
        return null;
    }

    const payload: SantaLinkPayload = { giver: values[0].trim(), receiver: values[1].trim() };
    FIELDS.slice(2).forEach((field, i) => {
        const value = (values[i + 2] as string | undefined)?.trim();
        if (value) {
            payload[field] = value;
        }
    });
    return payload;
}

/** Decodes a fragment (with or without `#`). Returns null for anything invalid; never throws. */
export function decodeSantaLink(fragment: string | null | undefined): SantaLinkPayload | null {
    if (typeof fragment !== 'string') {
        return null;
    }

    const raw = fragment.startsWith('#') ? fragment.slice(1) : fragment;
    if (raw.length > MAX_FRAGMENT_LENGTH || !raw.startsWith(PREFIX)) {
        return null;
    }

    const body = raw.slice(PREFIX.length);
    if (!/^[A-Za-z0-9_-]+$/.test(body)) {
        return null;
    }

    try {
        return toPayload(JSON.parse(fromBase64Url(body)));
    } catch {
        return null;
    }
}

/** Builds a shareable personal link: `baseUrl` with any existing fragment replaced. */
export function buildSantaLinkUrl(baseUrl: string, payload: SantaLinkPayload): string {
    const hashIndex = baseUrl.indexOf('#');
    const base = hashIndex === -1 ? baseUrl : baseUrl.slice(0, hashIndex);
    return `${base}#${encodeSantaLink(payload)}`;
}

/** Reads a personal link from `location.hash`; null outside the browser or when absent/invalid. */
export function readSantaLinkFromLocation(location: Pick<Location, 'hash'> | undefined = isBrowser() ? window.location : undefined): SantaLinkPayload | null {
    return location ? decodeSantaLink(location.hash) : null;
}
