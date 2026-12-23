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
