import { jest } from '@jest/globals';
import { LitElement, html } from 'lit';
import { TickController } from './tick-controller.js';

class TickHost extends LitElement {
    ticks: Date[] = [];
    clock = new TickController(this, { onTick: now => this.ticks.push(now) });

    override render() {
        return html`${this.clock.now.getSeconds()}`;
    }
}
customElements.define('tick-host', TickHost);

function setVisibility(state: DocumentVisibilityState) {
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => state });
    document.dispatchEvent(new Event('visibilitychange'));
}

describe('TickController', () => {
    beforeEach(() => {
        jest.useFakeTimers();
        jest.setSystemTime(new Date(2026, 11, 31, 23, 59, 58, 400));
    });

    afterEach(() => {
        document.body.innerHTML = '';
        setVisibility('visible');
        jest.useRealTimers();
    });

    it('ticks immediately on connect and then on each second boundary', () => {
        const host = document.createElement('tick-host') as TickHost;
        document.body.appendChild(host);
        expect(host.ticks).toHaveLength(1);
        expect(host.clock.running).toBe(true);

        jest.advanceTimersByTime(599);
        expect(host.ticks).toHaveLength(1);
        jest.advanceTimersByTime(10);
        expect(host.ticks).toHaveLength(2);
        expect(host.clock.now.getSeconds()).toBe(59);
        expect(host.clock.now.getMilliseconds()).toBeLessThan(50);

        jest.advanceTimersByTime(1000);
        expect(host.ticks).toHaveLength(3);
        expect(host.clock.now.getFullYear()).toBe(2027);
    });

    it('stops on disconnect', () => {
        const host = document.createElement('tick-host') as TickHost;
        document.body.appendChild(host);
        host.remove();
        expect(host.clock.running).toBe(false);
        expect(jest.getTimerCount()).toBe(0);
        jest.advanceTimersByTime(5000);
        expect(host.ticks).toHaveLength(1);
    });

    it('stops when onTick synchronously disconnects the host', () => {
        const host = document.createElement('tick-host') as TickHost;
        let calls = 0;
        host.clock = new TickController(host, { onTick: () => { calls++; host.remove(); } });
        document.body.appendChild(host);
        expect(calls).toBe(1);
        expect(host.clock.running).toBe(false);
        expect(jest.getTimerCount()).toBe(0);
        jest.advanceTimersByTime(5000);
        expect(calls).toBe(1);
    });

    it('pauses while hidden and catches up when visible', () => {
        const host = document.createElement('tick-host') as TickHost;
        document.body.appendChild(host);
        setVisibility('hidden');
        expect(host.clock.running).toBe(false);
        jest.advanceTimersByTime(10_000);
        expect(host.ticks).toHaveLength(1);

        setVisibility('visible');
        expect(host.ticks).toHaveLength(2);
        expect(host.clock.now.getTime()).toBe(Date.now());
        expect(host.clock.running).toBe(true);
    });

    it('does not start when connected while hidden', () => {
        setVisibility('hidden');
        const host = document.createElement('tick-host') as TickHost;
        document.body.appendChild(host);
        expect(host.ticks).toHaveLength(0);
        expect(host.clock.running).toBe(false);
    });

    it('requests a host update on tick', async () => {
        const host = document.createElement('tick-host') as TickHost;
        document.body.appendChild(host);
        jest.advanceTimersByTime(700);
        await host.updateComplete;
        expect(host.renderRoot.textContent).toContain('59');
    });
});
