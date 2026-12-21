import { isBrowser } from './DomUtils.js';

function getStorage(): Storage | null {
    if (!isBrowser()) {
        return null;
    }

    try {
        // Accessing localStorage itself can throw (blocked storage, sandboxed iframes).
        return window.localStorage ?? null;
    } catch {
        return null;
    }
}

/**
 * A string choice persisted in localStorage and validated against an allowed set.
 * Missing, invalid or unreadable values quietly fall back to the default; storage
 * failures (SSR, Safari private mode, quota) never throw.
 */
export class PersistedChoice<T extends string> {
    constructor(
        readonly key: string,
        readonly allowed: readonly T[],
        readonly fallback: T,
    ) {}

    isAllowed(value: unknown): value is T {
        return typeof value === 'string' && (this.allowed as readonly string[]).includes(value);
    }

    get(): T {
        try {
            const value = getStorage()?.getItem(this.key);
            return this.isAllowed(value) ? value : this.fallback;
        } catch {
            return this.fallback;
        }
    }

    /** Returns true when the value was valid and stored. */
    set(value: T): boolean {
        if (!this.isAllowed(value)) {
            return false;
        }

        try {
            const storage = getStorage();
            storage?.setItem(this.key, value);
            return storage !== null;
        } catch {
            return false;
        }
    }

    clear(): void {
        try {
            getStorage()?.removeItem(this.key);
        } catch {
            // Ignore: nothing to clear when storage is unavailable.
        }
    }
}
