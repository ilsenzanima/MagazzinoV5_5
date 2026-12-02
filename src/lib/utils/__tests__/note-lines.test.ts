import { applyNoteLine, findLineWithItem } from "../note-lines";

interface L { tempId: string; itemId: string; pieces: string; quantity: string; isChecked?: boolean; name?: string }
const fill = (l: L): L => ({ ...l, itemId: "A", name: "A", pieces: "2", quantity: "2" });
const line = (tempId: string, itemId = "", q = "", checked = false): L => ({ tempId, itemId, pieces: q, quantity: q, isChecked: checked });

describe("applyNoteLine", () => {
    it("compila la riga vuota se il materiale non c'è", () => {
        const r = applyNoteLine([line("1", "B", "1"), line("2")], "2", "A", fill, "2", "2");
        expect(r.merged).toBe(false);
        expect(r.lines[1]).toMatchObject({ itemId: "A", quantity: "2" });
    });

    it("somma alla riga esistente e scarta la riga di partenza", () => {
        const r = applyNoteLine([line("1", "A", "3"), line("2")], "2", "A", fill, "2", "2");
        expect(r.merged).toBe(true);
        expect(r.lines).toHaveLength(1);
        expect(r.lines[0]).toMatchObject({ tempId: "1", pieces: "5", quantity: "5" });
    });

    it("somma decimali senza errori di arrotondamento", () => {
        const r = applyNoteLine([line("1", "A", "0.1"), line("2")], "2", "A", fill, "0.2", "0.2");
        expect(r.lines[0].quantity).toBe("0.3");
    });

    it("non tocca una riga già spuntata: crea una riga a parte", () => {
        const r = applyNoteLine([line("1", "A", "3", true), line("2")], "2", "A", fill, "2", "2");
        expect(r.merged).toBe(false);
        expect(r.lines).toHaveLength(2);
        expect(r.lines[0].quantity).toBe("3");
        expect(r.lines[1]).toMatchObject({ itemId: "A", quantity: "2" });
    });

    it("rifare lo stesso materiale sulla stessa riga la sostituisce", () => {
        const r = applyNoteLine([line("1", "A", "3")], "1", "A", fill, "2", "2");
        expect(r.merged).toBe(false);
        expect(r.lines[0].quantity).toBe("2");
    });

    it("findLineWithItem ignora la riga esclusa", () => {
        expect(findLineWithItem([line("1", "A", "1")], "A", "1")).toBeUndefined();
    });
});
