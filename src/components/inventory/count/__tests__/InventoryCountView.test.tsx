import React from "react"
import { render, screen, waitFor } from "@testing-library/react"

const auth = { user: { id: "u1" }, userRole: "admin" as string }
jest.mock("@/components/auth-provider", () => ({ useAuth: () => auth }))
jest.mock("@/components/ui/confirm-host", () => ({ confirmDialog: jest.fn() }))
jest.mock("@/components/ui/notch-tabs", () => ({
  NotchTabs: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  NotchActions: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  NotchHelp: () => null,
  NotchSearch: () => null,
}))
jest.mock("@/lib/services/inventory-counts", () => ({
  inventoryCountsApi: { getOpen: jest.fn().mockResolvedValue(null), getPast: jest.fn().mockResolvedValue([]), getLines: jest.fn(), getEntries: jest.fn() },
  summarizeEntries: () => new Map(),
}))

import { InventoryCountView } from "../InventoryCountView"

describe("InventoryCountView senza inventario aperto", () => {
  it("l'admin vede il pulsante Avvia inventario", async () => {
    auth.userRole = "admin"
    render(<InventoryCountView />)
    await waitFor(() => expect(screen.getByRole("button", { name: /Avvia inventario/ })).toBeTruthy())
  })
  it("un operativo vede solo l'avviso", async () => {
    auth.userRole = "operativo"
    render(<InventoryCountView />)
    await waitFor(() => expect(screen.getByText(/nessun inventario aperto/)).toBeTruthy())
    expect(screen.queryByRole("button", { name: /Avvia inventario/ })).toBeNull()
  })
})
