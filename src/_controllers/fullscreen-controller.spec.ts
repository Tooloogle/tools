import { jest } from '@jest/globals';
import { LitElement, html } from 'lit';
import { FULLSCREEN_ATTRIBUTE, FullscreenController, FullscreenMode } from './fullscreen-controller.js';

class FsHost extends LitElement {
    changes: (FullscreenMode | null)[] = [];
    fullscreen = new FullscreenController(this, {
        target: () => this.renderRoot?.querySelector<HTMLElement>('.panel'),
        onChange: mode => this.changes.push(mode),
    });

    override render() {
        return html`<div class="panel" style="color: red">x</div>`;
    }
}
customElements.define('fs-host', FsHost);

const doc = document as Document & { fullscreenEnabled: boolean; fullscreenElement: Element | null };

async function mount() {
    const host = document.createElement('fs-host') as FsHost;
    document.body.appendChild(host);
    await host.updateComplete;
    return { host, panel: host.renderRoot.querySelector('.panel') as HTMLElement };
}

function mockNativeApi(enabled: boolean) {
    let current: Element | null = null;
    Object.defineProperty(document, 'fullscreenEnabled', { configurable: true, get: () => enabled });
    Object.defineProperty(document, 'fullscreenElement', { configurable: true, get: () => current });
    const request = jest.fn(function (this: Element) {
        // Document-level fullscreenElement is retargeted to the shadow host.
        current = (this.getRootNode() as ShadowRoot).host ?? this;
        document.dispatchEvent(new Event('fullscreenchange'));
        return Promise.resolve();
    });
    const exit = jest.fn(() => {
        current = null;
        document.dispatchEvent(new Event('fullscreenchange'));
        return Promise.resolve();
    });
    HTMLElement.prototype.requestFullscreen = request;
    document.exitFullscreen = exit;
    return { request, exit, userExit: () => exit() };
}

describe('FullscreenController', () => {
    afterEach(() => {
        document.body.innerHTML = '';
        delete (HTMLElement.prototype as Partial<HTMLElement>).requestFullscreen;
        delete (document as Partial<Document>).exitFullscreen;
        delete (document as Partial<typeof doc>).fullscreenEnabled;
        delete (document as Partial<typeof doc>).fullscreenElement;
        document.documentElement.style.overflow = '';
    });

    describe('overlay fallback (no Fullscreen API, e.g. iPhone Safari)', () => {
        it('enters a fixed overlay and restores styles on exit', async () => {
            const { host, panel } = await mount();
            expect(host.fullscreen.nativeSupported).toBe(false);

            await host.fullscreen.enter();
            expect(host.fullscreen.mode).toBe('overlay');
            expect(host.getAttribute(FULLSCREEN_ATTRIBUTE)).toBe('overlay');
            expect(panel.style.getPropertyValue('position')).toBe('fixed');
            expect(panel.style.getPropertyPriority('position')).toBe('important');
            expect(document.documentElement.style.overflow).toBe('hidden');

            await host.fullscreen.exit();
            expect(host.fullscreen.active).toBe(false);
            expect(host.hasAttribute(FULLSCREEN_ATTRIBUTE)).toBe(false);
            expect(panel.style.cssText).toBe('color: red;');
            expect(document.documentElement.style.overflow).toBe('');
            expect(host.changes).toEqual(['overlay', null]);
        });

        it('exits on Escape', async () => {
            const { host } = await mount();
            await host.fullscreen.toggle();
            document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
            expect(host.fullscreen.active).toBe(false);
        });

        it('exits on disconnect', async () => {
            const { host, panel } = await mount();
            await host.fullscreen.enter();
            host.remove();
            expect(host.fullscreen.active).toBe(false);
            expect(panel.style.position).toBe('');
            expect(document.documentElement.style.overflow).toBe('');
        });
    });

    describe('native Fullscreen API', () => {
        it('requests fullscreen on the target and tracks fullscreenchange', async () => {
            const api = mockNativeApi(true);
            const { host, panel } = await mount();
            expect(host.fullscreen.nativeSupported).toBe(true);

            await host.fullscreen.enter();
            expect(api.request.mock.contexts[0]).toBe(panel);
            expect(host.fullscreen.mode).toBe('native');
            expect(host.getAttribute(FULLSCREEN_ATTRIBUTE)).toBe('native');

            await api.userExit();
            expect(host.fullscreen.active).toBe(false);
            expect(host.changes).toEqual(['native', null]);
        });

        it('exits native fullscreen via exit() and on disconnect', async () => {
            const api = mockNativeApi(true);
            const { host } = await mount();
            await host.fullscreen.enter();
            await host.fullscreen.exit();
            expect(api.exit).toHaveBeenCalledTimes(1);

            await host.fullscreen.enter();
            host.remove();
            expect(api.exit).toHaveBeenCalledTimes(2);
            expect(host.fullscreen.active).toBe(false);
        });

        it('falls back to the overlay when the request is rejected', async () => {
            const api = mockNativeApi(true);
            api.request.mockImplementationOnce(() => Promise.reject(new TypeError('not allowed')));
            const { host } = await mount();
            await host.fullscreen.enter();
            expect(host.fullscreen.mode).toBe('overlay');
        });

        it('uses the overlay when fullscreen is disabled', async () => {
            const api = mockNativeApi(false);
            const { host } = await mount();
            await host.fullscreen.enter();
            expect(api.request).not.toHaveBeenCalled();
            expect(host.fullscreen.mode).toBe('overlay');
        });
    });

    describe('wake lock', () => {
        afterEach(() => {
            delete (navigator as { wakeLock?: unknown }).wakeLock;
        });

        it('acquires while fullscreen and releases on exit when enabled', async () => {
            const release = jest.fn(() => Promise.resolve());
            const request = jest.fn(() => Promise.resolve({ release }));
            Object.defineProperty(navigator, 'wakeLock', { configurable: true, value: { request } });
            const host = document.createElement('fs-host') as FsHost;
            host.fullscreen = new FullscreenController(host, { wakeLock: true });
            document.body.appendChild(host);

            await host.fullscreen.enter();
            await Promise.resolve();
            expect(request).toHaveBeenCalledWith('screen');
            await host.fullscreen.exit();
            expect(release).toHaveBeenCalled();
        });
    });
});
