import { drawSecretSanta, parseNames } from "./secret-santa.js";

describe("secret santa utils", () => {
    it("parses names by newline/comma and removes duplicates", () => {
        expect(parseNames("Asha, ravi\n asha \n\nMeera")).toEqual([
            "Asha",
            "ravi",
            "Meera",
        ]);
    });

    it("requires at least 3 names", () => {
        expect(() => drawSecretSanta(["a", "b"])).toThrow();
    });

    it("assigns everyone once and nobody to themselves", () => {
        const names = ["A", "B", "C", "D", "E"];
        for (let i = 0; i < 50; i++) {
            const pairs = drawSecretSanta(names);
            expect(pairs.map((p) => p.giver).sort()).toEqual(names);
            expect(pairs.map((p) => p.receiver).sort()).toEqual(names);
            expect(pairs.every((p) => p.giver !== p.receiver)).toBe(true);
        }
    });

    it("returns pairs in input order so row order does not reveal the cycle", () => {
        const names = ["Asha", "Ravi", "Meera", "Kabir"];
        for (let i = 0; i < 50; i++) {
            expect(drawSecretSanta(names).map((p) => p.giver)).toEqual(names);
        }
    });

    it("still forms a single cycle after reordering", () => {
        const names = ["Asha", "Ravi", "Meera", "Kabir", "Divya"];
        for (let i = 0; i < 50; i++) {
            const receiverOf = new Map(
                drawSecretSanta(names).map((p) => [p.giver, p.receiver]),
            );

            const visited = new Set<string>();
            let current = names[0];
            for (let step = 0; step < names.length; step++) {
                visited.add(current);
                current = receiverOf.get(current) as string;
            }

            expect(visited.size).toBe(names.length);
            expect(current).toBe(names[0]);
        }
    });
});
