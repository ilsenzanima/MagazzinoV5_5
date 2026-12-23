import { renderHook } from "@testing-library/react"
import { getPageActions, usePageActions } from "../page-actions"

describe("usePageActions", () => {
  it("registra le voci, toglie i doppioni e le rimuove allo smontaggio", () => {
    const a = renderHook(() => usePageActions([{ label: "Modifica" }, { label: "Elimina", danger: true }]))
    const b = renderHook(() => usePageActions([{ label: "Modifica" }, { label: "Scarica" }]))
    expect(getPageActions().map(x => x.label)).toEqual(["Modifica", "Elimina", "Scarica"])
    a.unmount()
    expect(getPageActions().map(x => x.label)).toEqual(["Modifica", "Scarica"])
    b.unmount()
    expect(getPageActions()).toEqual([])
  })
})

import { findRowActionsId, getRowActions, useRowActions, ROW_ACTIONS_ATTR } from "../page-actions"

describe("azioni di riga", () => {
  it("registra le voci della riga e le ritrova dal punto cliccato", () => {
    const hook = renderHook(() => useRowActions([{ label: "Modifica", contextOnly: true }, { label: "Stampa" }]))
    const id = hook.result.current
    document.body.innerHTML = `<table><tr id="r1"><td id="c1">x</td><td><span ${ROW_ACTIONS_ATTR}="${id}"></span></td></tr><tr id="r2"><td id="c2">y</td></tr></table>`
    expect(findRowActionsId(document.getElementById("c1"))).toBe(id)
    expect(findRowActionsId(document.getElementById("c2"))).toBeNull()
    expect(getRowActions(id).map(a => a.label)).toEqual(["Modifica", "Stampa"])
    hook.unmount()
    expect(getRowActions(id)).toEqual([])
  })
})

import { useRowActionsProvider } from "../page-actions"

describe("fornitore di voci per le celle", () => {
  it("calcola le voci dalla cella cliccata", () => {
    const hook = renderHook(() => useRowActionsProvider("cella", el => [{ label: `Giorno ${el.getAttribute("data-d")}` }]))
    document.body.innerHTML = `<table><tr><td id="c" data-ctx-row ${ROW_ACTIONS_ATTR}="cella" data-d="5">x</td></tr></table>`
    const cell = document.getElementById("c")
    expect(findRowActionsId(cell)).toBe("cella")
    expect(getRowActions("cella", cell).map(a => a.label)).toEqual(["Giorno 5"])
    expect(getRowActions("cella")).toEqual([])
    hook.unmount()
    expect(getRowActions("cella", cell)).toEqual([])
  })
})
