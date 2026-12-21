import React from "react"
import { render, screen, fireEvent } from "@testing-library/react"

jest.mock("@/components/auth-provider", () => ({ useAuth: () => ({ user: { id: "u1" }, userRole: "admin" }) }))
jest.mock("@/lib/services/inventory-counts", () => ({
  COUNT_PHOTO_TYPES: ["image/jpeg"],
  checkCountPhoto: () => null,
  inventoryCountsApi: { addEntry: jest.fn(), removeEntry: jest.fn(), savePackSize: jest.fn() },
}))

import { CountEntryDialog } from "../CountEntryDialog"

const line = {
  id: "l1", itemId: "i1", sortRank: 1, usageCount: 0, hasStockElsewhere: false, isPriority: true, status: "da_contare" as const,
  code: "A1", name: "Tassello", model: "", brand: "", category: "", unit: "pz", coefficient: 1, packQuantity: null, imageUrl: null, finalPieces: null, note: null,
}

describe("CountEntryDialog: scatole e pezzi per scatola", () => {
  it("senza pezzi per scatola il totale non va a zero, poi si calcola", () => {
    render(<CountEntryDialog countId="c1" line={line} onClose={() => {}} onSaved={() => {}} />)
    const total = screen.getByPlaceholderText("0") as HTMLInputElement
    const [packs, size] = screen.getAllByRole("textbox").filter(i => i !== total) as HTMLInputElement[]
    fireEvent.change(packs, { target: { value: "3" } })
    expect(total.value).toBe("")
    expect(screen.getByText(/Scrivi quanti pezzi ci sono in una scatola per calcolare/)).toBeTruthy()
    fireEvent.change(size, { target: { value: "12" } })
    expect(total.value).toBe("36")
    // l'articolo non ha i pezzi per scatola: l'admin puo salvarli anche sull'articolo
    expect(screen.getByText(/Salva i pezzi per scatola anche sull'articolo/)).toBeTruthy()
  })
})
