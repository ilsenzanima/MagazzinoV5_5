import { CHANGELOG, compareVersions, getNewsSince, hasUnseenNews, type ChangelogEntry } from "../changelog";
// eslint-disable-next-line @typescript-eslint/no-require-imports
const pkg = require("../../../package.json") as { version: string };

const sample: ChangelogEntry[] = [
  { version: "5.5.2", date: "2026-12-01", title: "b", items: ["x"] },
  { version: "5.5.1", date: "2026-11-29", title: "a", items: ["y"] },
  { version: "5.6.0", date: "2026-12-10", title: "c", items: ["z"] },
];

describe("changelog", () => {
  it("la voce piu' recente ha lo stesso numero di package.json", () => {
    const latest = [...CHANGELOG].sort((a, b) => compareVersions(b.version, a.version))[0];
    expect(latest.version).toBe(pkg.version);
  });

  it("confronta i numeri di versione", () => {
    expect(compareVersions("5.5.1", "5.5.1")).toBe(0);
    expect(compareVersions("5.5.2", "5.5.1")).toBeGreaterThan(0);
    expect(compareVersions("5.10.0", "5.9.9")).toBeGreaterThan(0);
    expect(compareVersions("5.5", "5.5.0")).toBe(0);
  });

  it("mostra tutte le novita' a chi non ha mai visto nulla", () => {
    expect(getNewsSince(null, sample).map((e) => e.version)).toEqual(["5.6.0", "5.5.2", "5.5.1"]);
    expect(getNewsSince("", sample)).toHaveLength(3);
  });

  it("mostra solo le novita' uscite dopo l'ultima versione vista", () => {
    expect(getNewsSince("5.5.1", sample).map((e) => e.version)).toEqual(["5.6.0", "5.5.2"]);
    expect(getNewsSince("5.6.0", sample)).toEqual([]);
  });

  it("la scheda riappare solo con una versione nuova", () => {
    expect(hasUnseenNews("5.6.0", sample)).toBe(false);
    expect(hasUnseenNews("5.5.2", sample)).toBe(true);
  });
});
