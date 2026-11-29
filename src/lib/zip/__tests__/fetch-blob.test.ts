/** @jest-environment node */
import { fetchBlobWithTimeout } from "../fetch-blob";

describe("fetchBlobWithTimeout", () => {
    afterEach(() => jest.restoreAllMocks());

    it("restituisce il blob quando la risposta e' ok", async () => {
        global.fetch = jest.fn().mockResolvedValue({ ok: true, blob: async () => new Blob(["ciao"]) }) as any;
        const blob = await fetchBlobWithTimeout("/x", 1000);
        expect(blob.size).toBe(4);
    });

    it("lancia un errore chiaro su HTTP non ok", async () => {
        global.fetch = jest.fn().mockResolvedValue({ ok: false, status: 404 }) as any;
        await expect(fetchBlobWithTimeout("/x", 1000)).rejects.toThrow("HTTP 404");
    });

    it("va in timeout se la richiesta non termina", async () => {
        global.fetch = jest.fn((_u: string, init: any) =>
            new Promise((_res, rej) => init.signal.addEventListener("abort", () => rej(new Error("aborted"))))
        ) as any;
        await expect(fetchBlobWithTimeout("/x", 20)).rejects.toThrow("Timeout");
    });
});
