// The root scroll lock is shared: several overlays may be open, and the page must
// unlock only when the last one closes, back to the value it had before the first.
let lockCount = 0;
let overflowBeforeLock = '';

export function lockRootScroll(): void {
    if (lockCount++ === 0) {
        overflowBeforeLock = document.documentElement.style.overflow;
    }

    document.documentElement.style.overflow = 'hidden';
}

export function unlockRootScroll(): void {
    if (lockCount > 0 && --lockCount === 0) {
        document.documentElement.style.overflow = overflowBeforeLock;
    }
}
