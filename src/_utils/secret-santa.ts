export interface SantaPair {
    giver: string;
    receiver: string;
}

export function parseNames(input: string): string[] {
    const seen = new Set<string>();
    const names: string[] = [];
    for (const raw of input.split(/[\n,]+/)) {
        const name = raw.trim();
        const key = name.toLowerCase();
        if (name && !seen.has(key)) {
            seen.add(key);
            names.push(name);
        }
    }

    return names;
}

/** Random cyclic assignment: everyone gives and receives exactly once, nobody draws themselves. */
export function drawSecretSanta(names: string[], random: () => number = Math.random): SantaPair[] {
    if (names.length < 3) {
        throw new Error('Add at least 3 unique names.');
    }

    const order = [...names];
    for (let i = order.length - 1; i > 0; i--) {
        const j = Math.floor(random() * (i + 1));
        [order[i], order[j]] = [order[j], order[i]];
    }

    return order.map((giver, i) => ({ giver, receiver: order[(i + 1) % order.length] }));
}
