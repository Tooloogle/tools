import {
    buildSantaLinkUrl,
    decodeSantaLink,
    encodeSantaLink,
    readSantaLinkFromLocation,
    SANTA_LINK_MAX_FIELD_LENGTH,
} from './secret-santa-link.js';

describe('secret santa link codec', () => {
    const full = { giver: 'Ana', receiver: 'Ravi', groupName: 'Family Christmas', budget: '$20', date: '2026-12-25' };

    it('round-trips a full payload', () => {
        const fragment = encodeSantaLink(full);
        expect(fragment).toMatch(/^ss1\.[A-Za-z0-9_-]+$/);
        expect(decodeSantaLink(fragment)).toEqual(full);
        expect(decodeSantaLink(`#${fragment}`)).toEqual(full);
    });

    it('round-trips Unicode names and omits empty optional fields', () => {
        const payload = { giver: 'Zoë 🎅', receiver: 'नेहा', budget: '₹500' };
        expect(decodeSantaLink(encodeSantaLink(payload))).toEqual(payload);
        expect(decodeSantaLink(encodeSantaLink({ giver: ' A ', receiver: 'B', groupName: '  ' })))
            .toEqual({ giver: 'A', receiver: 'B' });
    });

    it('does not expose names in plain text', () => {
        expect(encodeSantaLink(full)).not.toMatch(/Ravi|Ana/);
    });

    it('rejects invalid input on encode', () => {
        expect(() => encodeSantaLink({ giver: '', receiver: 'B' })).toThrow(RangeError);
        expect(() => encodeSantaLink({ giver: 'A', receiver: 'x'.repeat(SANTA_LINK_MAX_FIELD_LENGTH + 1) })).toThrow(RangeError);
    });

    it('replaces lone surrogates instead of throwing', () => {
        expect(decodeSantaLink(encodeSantaLink({ giver: 'A\uD800', receiver: 'B' }))?.giver).toBe('A\uFFFD');
    });

    it('never returns a fragment its own decoder rejects', () => {
        const filled = (char: string) => char.repeat(SANTA_LINK_MAX_FIELD_LENGTH);
        const escaped = { giver: filled('\0'), receiver: filled('\0'), groupName: filled('\0'), budget: filled('\0'), date: filled('\0') };
        expect(() => encodeSantaLink(escaped)).toThrow(RangeError);

        const wide = { giver: filled('é'), receiver: filled('ü'), groupName: filled('ñ'), budget: filled('ç'), date: filled('ø') };
        const fragment = encodeSantaLink(wide);
        expect(fragment.length).toBeLessThanOrEqual(2048);
        expect(decodeSantaLink(fragment)).toEqual(wide);
    });

    it.each([
        ['empty', ''],
        ['null', null],
        ['other fragment', '#section-2'],
        ['wrong version', 'ss2.WyJBIiwiQiJd'],
        ['bad characters', 'ss1.abc+/='],
        ['not base64', 'ss1.@@@'],
        ['not JSON', `ss1.${btoa('hello').replace(/=+$/, '')}`],
        ['object not array', `ss1.${btoa('{"giver":"A"}').replace(/=+$/, '')}`],
        ['missing receiver', `ss1.${btoa('["A"]').replace(/=+$/, '')}`],
        ['blank receiver', `ss1.${btoa('["A"," "]').replace(/=+$/, '')}`],
        ['non-string field', `ss1.${btoa('["A","B",3]').replace(/=+$/, '')}`],
        ['too many fields', `ss1.${btoa('["A","B","","","",""]').replace(/=+$/, '')}`],
        ['invalid UTF-8', `ss1.${btoa('["\xff"]').replace(/=+$/, '')}`],
        ['oversized', `ss1.${'A'.repeat(5000)}`],
    ])('returns null for %s input', (_label, input) => {
        expect(decodeSantaLink(input)).toBeNull();
    });

    it('returns null for a tampered fragment', () => {
        const fragment = encodeSantaLink(full);
        expect(decodeSantaLink(fragment.slice(0, -3))).toBeNull();
    });

    it('keeps links a sensible size', () => {
        const max = 'x'.repeat(SANTA_LINK_MAX_FIELD_LENGTH);
        expect(encodeSantaLink(full).length).toBeLessThan(120);
        const fragment = encodeSantaLink({ giver: max, receiver: max, groupName: max, budget: max, date: max });
        expect(decodeSantaLink(fragment)?.giver).toBe(max);
        expect(fragment.length).toBeLessThan(2048);
    });

    it('builds a URL replacing any existing fragment', () => {
        const url = buildSantaLinkUrl('https://www.tooloogle.com/tools/secret-santa-picker?x=1#old', { giver: 'A', receiver: 'B' });
        expect(url).toMatch(/^https:\/\/www\.tooloogle\.com\/tools\/secret-santa-picker\?x=1#ss1\./);
        expect(decodeSantaLink(new URL(url).hash)).toEqual({ giver: 'A', receiver: 'B' });
    });

    it('reads from location.hash', () => {
        expect(readSantaLinkFromLocation({ hash: `#${encodeSantaLink(full)}` })).toEqual(full);
        expect(readSantaLinkFromLocation({ hash: '' })).toBeNull();
        window.location.hash = encodeSantaLink({ giver: 'A', receiver: 'B' });
        expect(readSantaLinkFromLocation()).toEqual({ giver: 'A', receiver: 'B' });
        window.location.hash = '';
    });
});
