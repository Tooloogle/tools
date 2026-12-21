import { jest } from '@jest/globals';
import { PersistedChoice } from './persisted-choice.js';

const VARIANTS = ['night-town', 'retro-led', 'text'] as const;
type Variant = typeof VARIANTS[number];

describe('PersistedChoice', () => {
    const key = 't-test-variant';
    const choice = () => new PersistedChoice<Variant>(key, VARIANTS, 'night-town');

    afterEach(async () => {
        jest.restoreAllMocks();
        localStorage.clear();
        // jsdom's Storage schedules a real setTimeout(0) per write; let it run before the worker exits.
        await new Promise(resolve => setTimeout(resolve, 0));
    });

    it('falls back to the default when nothing is saved', () => {
        expect(choice().get()).toBe('night-town');
    });

    it('round-trips a valid value', () => {
        expect(choice().set('retro-led')).toBe(true);
        expect(localStorage.getItem(key)).toBe('retro-led');
        expect(choice().get()).toBe('retro-led');
    });

    it('ignores invalid stored and written values', () => {
        localStorage.setItem(key, 'hacked');
        expect(choice().get()).toBe('night-town');
        expect(choice().set('nope' as Variant)).toBe(false);
        expect(localStorage.getItem(key)).toBe('hacked');
    });

    it('clears the stored value', () => {
        choice().set('text');
        choice().clear();
        expect(localStorage.getItem(key)).toBeNull();
    });

    it('never throws when storage throws', () => {
        jest.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new Error('SecurityError'); });
        jest.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('QuotaExceededError'); });
        jest.spyOn(Storage.prototype, 'removeItem').mockImplementation(() => { throw new Error('SecurityError'); });
        expect(choice().get()).toBe('night-town');
        expect(choice().set('text')).toBe(false);
        expect(() => choice().clear()).not.toThrow();
    });

    it('never throws when localStorage access itself throws', () => {
        jest.spyOn(window, 'localStorage', 'get').mockImplementation(() => { throw new Error('SecurityError'); });
        expect(choice().get()).toBe('night-town');
        expect(choice().set('text')).toBe(false);
    });
});
