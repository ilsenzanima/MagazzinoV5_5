import { findLinkHref, shouldUseNativeMenu } from "../targets"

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
