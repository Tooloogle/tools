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

        it('does nothing when the host is not connected', async () => {
            const detached = document.createElement('fs-host') as FsHost;
            await detached.fullscreen.enter();
            expect(detached.fullscreen.active).toBe(false);

            const { host } = await mount();
            host.remove();
            await host.fullscreen.enter();
            expect(host.fullscreen.active).toBe(false);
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

        describe('a request still in flight', () => {
            function deferRequest(api: ReturnType<typeof mockNativeApi>) {
                let settle: { resolve: () => void; reject: () => void } = { resolve: () => undefined, reject: () => undefined };
                api.request.mockImplementationOnce(function (this: Element) {
                    const el = this;
                    return new Promise<void>((resolve, reject) => {
                        settle = {
                            resolve: () => {
                                // Grant fullscreen the way the browser would, then resolve.
                                (api.request.getMockImplementation() as (this: Element) => Promise<void>).call(el);
                                resolve();
                            },
                            reject: () => reject(new TypeError('not allowed')),
                        };
                    });
                });
                return () => settle;
            }

            it('does not fall back to the overlay after exit()', async () => {
                const api = mockNativeApi(true);
                const settle = deferRequest(api);
                const { host, panel } = await mount();
                const entering = host.fullscreen.enter();
                await host.fullscreen.exit();
                settle().reject();
                await entering;
                expect(host.fullscreen.active).toBe(false);
                expect(panel.style.position).toBe('');
                expect(document.documentElement.style.overflow).toBe('');
            });

            it('does not fall back to the overlay on a disconnected host', async () => {
                const api = mockNativeApi(true);
                const settle = deferRequest(api);
                const { host, panel } = await mount();
                const entering = host.fullscreen.enter();
                host.remove();
                settle().reject();
                await entering;
                expect(host.fullscreen.active).toBe(false);
                expect(host.hasAttribute(FULLSCREEN_ATTRIBUTE)).toBe(false);
                expect(panel.style.position).toBe('');
                expect(document.documentElement.style.overflow).toBe('');
            });

            it('leaves native fullscreen granted after exit()', async () => {
                const api = mockNativeApi(true);
                const settle = deferRequest(api);
                const { host } = await mount();
                const entering = host.fullscreen.enter();
                await host.fullscreen.exit();
                settle().resolve();
                await entering;
                expect(api.exit).toHaveBeenCalledTimes(1);
                expect(document.fullscreenElement).toBeNull();
                expect(host.fullscreen.active).toBe(false);
                expect(host.changes).toEqual([]);
            });

            it('reuses the request in flight when entering again', async () => {
                const api = mockNativeApi(true);
                const settle = deferRequest(api);
                const { host } = await mount();
                const first = host.fullscreen.enter();
                await host.fullscreen.exit();
                const second = host.fullscreen.enter();
                expect(api.request).toHaveBeenCalledTimes(1);
                settle().resolve();
                await Promise.all([first, second]);
                expect(host.fullscreen.mode).toBe('native');
                expect(api.exit).not.toHaveBeenCalled();
            });

            it('discards a late grant after enter and exit are repeated while it is in flight', async () => {
                const api = mockNativeApi(true);
                const settle = deferRequest(api);
                const { host } = await mount();
                const first = host.fullscreen.enter();
                await host.fullscreen.exit();
                const second = host.fullscreen.enter();
                await host.fullscreen.exit();
                settle().resolve();
                await Promise.all([first, second]);
                expect(api.request).toHaveBeenCalledTimes(1);
                expect(document.fullscreenElement).toBeNull();
                expect(host.fullscreen.active).toBe(false);
                expect(host.changes).toEqual([]);
            });

            it('keeps the overlay when a grant nobody is waiting for arrives', async () => {
                const api = mockNativeApi(true);
                const settle = deferRequest(api);
                const { host, panel } = await mount();
                const entering = host.fullscreen.enter();
                await host.fullscreen.exit();
                const reentering = host.fullscreen.enter();
                settle().reject();
                await Promise.all([entering, reentering]);
                expect(host.fullscreen.mode).toBe('overlay');

                // The browser grants an earlier request late.
                await (api.request.getMockImplementation() as (this: Element) => Promise<void>).call(panel);
                expect(document.fullscreenElement).toBeNull();
                expect(host.fullscreen.mode).toBe('overlay');
                await host.fullscreen.exit();
                expect(document.documentElement.style.overflow).toBe('');
            });

            it("ignores another element's fullscreen error", async () => {
                const api = mockNativeApi(true);
                const settleA = deferRequest(api);
                api.request.mockImplementationOnce(function (this: Element) {
                    this.dispatchEvent(new Event('fullscreenerror', { bubbles: true, composed: true }));
                    return new Promise<void>(() => undefined);
                });
                const a = await mount();
                const b = await mount();
                const enteringA = a.host.fullscreen.enter();
                const enteringB = b.host.fullscreen.enter();
                await enteringB;
                expect(b.host.fullscreen.mode).toBe('overlay');
                expect(a.host.fullscreen.active).toBe(false);

                settleA().resolve();
                await enteringA;
                expect(a.host.fullscreen.mode).toBe('native');
                expect(a.panel.style.position).toBe('');
            });
        });
    });

    describe('legacy prefixed API that returns nothing', () => {
        type WebkitDoc = { webkitFullscreenEnabled?: boolean; webkitFullscreenElement?: Element | null };
        type WebkitEl = { webkitRequestFullscreen?: () => void };

        function mockWebkitApi(grant: boolean | null) {
            let current: Element | null = null;
            Object.defineProperty(document, 'webkitFullscreenEnabled', { configurable: true, get: () => true });
            Object.defineProperty(document, 'webkitFullscreenElement', { configurable: true, get: () => current });
            (HTMLElement.prototype as WebkitEl).webkitRequestFullscreen = function (this: Element) {
                setTimeout(() => {
                    if (grant === null) {
                        return;
                    }

                    if (grant) {
                        current = (this.getRootNode() as ShadowRoot).host ?? this;
                    }

                    document.dispatchEvent(new Event(grant ? 'webkitfullscreenchange' : 'webkitfullscreenerror'));
                }, 0);
            };
        }

        afterEach(() => {
            delete (HTMLElement.prototype as WebkitEl).webkitRequestFullscreen;
            delete (document as WebkitDoc).webkitFullscreenEnabled;
            delete (document as WebkitDoc).webkitFullscreenElement;
        });

        it('falls back to the overlay when the request fails asynchronously', async () => {
            mockWebkitApi(false);
            const { host } = await mount();
            expect(host.fullscreen.nativeSupported).toBe(true);
            await host.fullscreen.enter();
            expect(host.fullscreen.mode).toBe('overlay');
        });

        it('stops listening for the request when the host disconnects', async () => {
            mockWebkitApi(null);
            const removed: string[] = [];
            const remove = document.removeEventListener.bind(document);
            document.removeEventListener = ((type: string, listener: EventListenerOrEventListenerObject, options?: boolean | EventListenerOptions) => {
                removed.push(type);
                remove(type, listener, options);
            }) as typeof document.removeEventListener;
            const { host } = await mount();
            const entering = host.fullscreen.enter();
            host.remove();
            await entering;
            delete (document as Partial<Document>).removeEventListener;
            expect(removed).toEqual(expect.arrayContaining(['webkitfullscreenchange', 'webkitfullscreenerror']));
            expect(host.fullscreen.active).toBe(false);
        });

        it('enters native mode only once the change event confirms it', async () => {
            mockWebkitApi(true);
            const { host } = await mount();
            await host.fullscreen.enter();
            expect(host.fullscreen.mode).toBe('native');
        });
    });

    describe('shared scroll lock', () => {
        it('keeps the page locked until the last overlay closes, in either order', async () => {
            document.documentElement.style.overflow = 'scroll';
            const a = await mount();
            const b = await mount();
            await a.host.fullscreen.enter();
            await b.host.fullscreen.enter();
            await a.host.fullscreen.exit();
            expect(document.documentElement.style.overflow).toBe('hidden');
            await b.host.fullscreen.exit();
            expect(document.documentElement.style.overflow).toBe('scroll');

            await a.host.fullscreen.enter();
            await b.host.fullscreen.enter();
            b.host.remove();
            expect(document.documentElement.style.overflow).toBe('hidden');
            a.host.remove();
            expect(document.documentElement.style.overflow).toBe('scroll');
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

        it('keeps a single lock when a fast exit and re-enter race two requests', async () => {
            const sentinels: { release: jest.Mock<() => Promise<void>> }[] = [];
            const resolvers: (() => void)[] = [];
            const request = jest.fn(() => new Promise(resolve => {
                const sentinel = { release: jest.fn(() => Promise.resolve()) };
                sentinels.push(sentinel);
                resolvers.push(() => resolve(sentinel));
            }));
            Object.defineProperty(navigator, 'wakeLock', { configurable: true, value: { request } });
            const host = document.createElement('fs-host') as FsHost;
            host.fullscreen = new FullscreenController(host, { wakeLock: true });
            document.body.appendChild(host);

            await host.fullscreen.enter();
            await host.fullscreen.exit();
            await host.fullscreen.enter();
            resolvers.forEach(resolve => resolve());
            await new Promise(resolve => setTimeout(resolve, 0));
            expect(request).toHaveBeenCalledTimes(2);
            expect(sentinels[0].release).not.toHaveBeenCalled();
            expect(sentinels[1].release).toHaveBeenCalledTimes(1);

            await host.fullscreen.exit();
            expect(sentinels[0].release).toHaveBeenCalledTimes(1);
        });
    });
});
