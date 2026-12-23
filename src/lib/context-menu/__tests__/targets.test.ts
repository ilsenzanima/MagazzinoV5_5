import { describeElement, formatElementReport, ctxItem, isCreationPath, findCtxItem, findLinkHref, parseQuantityInput, shouldUseNativeMenu } from "../targets"

const mount = (html: string) => {
  document.body.innerHTML = html
  return document.body
}

describe("shouldUseNativeMenu", () => {
  it("lascia il menu del browser nei campi di testo", () => {
    const b = mount(`<input id="a" /><textarea id="b"></textarea><div contenteditable="true"><span id="c">x</span></div>`)
    expect(shouldUseNativeMenu(b.querySelector("#a"), {})).toBe(true)
    expect(shouldUseNativeMenu(b.querySelector("#b"), {})).toBe(true)
    expect(shouldUseNativeMenu(b.querySelector("#c"), {})).toBe(true)
  })
  it("usa il nostro menu su pulsanti e caselle", () => {
    const b = mount(`<input id="a" type="checkbox" /><button id="b">Ok</button><p id="c">testo</p>`)
    expect(shouldUseNativeMenu(b.querySelector("#a"), {})).toBe(false)
    expect(shouldUseNativeMenu(b.querySelector("#b"), {})).toBe(false)
    expect(shouldUseNativeMenu(b.querySelector("#c"), {})).toBe(false)
  })
  it("Maiusc, stampa e data-native-menu tengono il menu del browser", () => {
    const b = mount(`<div data-native-menu><span id="a">x</span></div><p id="b">y</p>`)
    expect(shouldUseNativeMenu(b.querySelector("#a"), {})).toBe(true)
    expect(shouldUseNativeMenu(b.querySelector("#b"), { shiftKey: true })).toBe(true)
    expect(shouldUseNativeMenu(b.querySelector("#b"), { pathname: "/print/ddt" })).toBe(true)
    expect(shouldUseNativeMenu(b.querySelector("#b"), { pathname: "/inventory" })).toBe(false)
  })
})

describe("findLinkHref", () => {
  it("trova link e righe cliccabili e li rende assoluti", () => {
    const b = mount(`<a href="/jobs/1"><span id="a">x</span></a><table><tr data-ctx-href="/inventory/9"><td id="b">y</td></tr></table><p id="c">z</p>`)
    expect(findLinkHref(b.querySelector("#a"), "https://sito.it/dashboard")).toBe("https://sito.it/jobs/1")
    expect(findLinkHref(b.querySelector("#b"), "https://sito.it/dashboard")).toBe("https://sito.it/inventory/9")
    expect(findLinkHref(b.querySelector("#c"), "https://sito.it/dashboard")).toBeNull()
  })
  it("ignora # e javascript:", () => {
    const b = mount(`<a id="a" href="#">x</a><a id="b" href="javascript:void(0)">y</a>`)
    expect(findLinkHref(b.querySelector("#a"), "https://sito.it/")).toBeNull()
    expect(findLinkHref(b.querySelector("#b"), "https://sito.it/")).toBeNull()
  })
})

describe("articoli", () => {
  it("ctxItem + findCtxItem fanno il giro", () => {
    const attrs = ctxItem("abc", "Vite 4x40", "V-001")
    document.body.innerHTML = `<table><tr id="r"><td id="c">x</td></tr></table>`
    const row = document.getElementById("r")!
    Object.entries(attrs).forEach(([k, v]) => row.setAttribute(k, v))
    expect(findCtxItem(document.getElementById("c"))).toEqual({ id: "abc", name: "Vite 4x40", code: "V-001" })
    expect(findCtxItem(document.body)).toBeNull()
    expect(ctxItem(null, "x")).toEqual({})
  })
  it("parseQuantityInput accetta virgola e rifiuta il resto", () => {
    expect(parseQuantityInput("1,5")).toBe(1.5)
    expect(parseQuantityInput(" 12 ")).toBe(12)
    expect(parseQuantityInput("")).toBeNull()
    expect(parseQuantityInput("abc")).toBeNull()
  })
})

describe("isCreationPath", () => {
  it("riconosce le pagine di creazione e modifica", () => {
    expect(isCreationPath("/movements/new")).toBe(true)
    expect(isCreationPath("/purchases/new")).toBe(true)
    expect(isCreationPath("/jobs/new")).toBe(true)
    expect(isCreationPath("/load-notes/123/edit")).toBe(true)
    expect(isCreationPath("/inventory")).toBe(false)
    expect(isCreationPath("/jobs/abc")).toBe(false)
    expect(isCreationPath("/newsletter")).toBe(false)
  })
})

describe("segnala elemento", () => {
  it("descrive un pulsante dentro una riga senza leggere i valori dei campi", () => {
    document.body.innerHTML = `<main><table><tr><td>Vite 4x40</td><td><button id="b" aria-label="Elimina riga"><svg></svg></button><input id="i" placeholder="Quantità" value="segreto" /></td></tr></table></main>`
    const info = describeElement(document.getElementById("b"))!
    expect(info.kind).toBe("pulsante")
    expect(info.label).toBe("Elimina riga")
    expect(info.row).toContain("Vite 4x40")
    expect(info.path).toContain("button#b")
    const field = describeElement(document.getElementById("i"))!
    expect(field.kind).toBe("campo")
    expect(field.label).toBe("Quantità")
    expect(JSON.stringify(field)).not.toContain("segreto")
  })
  it("lo sfondo della pagina non è un elemento", () => {
    expect(describeElement(document.body)).toBeNull()
  })
  it("il testo finale contiene elemento e dispositivo", () => {
    const txt = formatElementReport(
      { kind: "pulsante", label: "Salva", row: "", path: "main > button", x: 1, y: 2, width: 30, height: 10 },
      { viewport: "390×800", screen: "390×844", pixelRatio: 3, touch: true, userAgent: "UA", version: "5.9.0" },
    )
    expect(txt).toContain("pulsante «Salva»")
    expect(txt).toContain("touch")
    expect(txt).toContain("5.9.0")
    expect(formatElementReport(null, { viewport: "a", screen: "b", pixelRatio: 1, touch: false, userAgent: "u", version: "v" })).not.toContain("Elemento:")
  })
})
