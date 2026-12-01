"use client"

import { useState } from "react"
import { AlertCircle, Loader2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { MIN_PASSWORD_LENGTH } from "@/lib/password-policy"

// Creazione di un nuovo utente da parte di un admin (la registrazione libera non esiste piu')
export function CreateUserDialog({ open, onOpenChange, onCreated }: { open: boolean; onOpenChange: (open: boolean) => void; onCreated: (email: string) => void }) {
  const [email, setEmail] = useState("")
  const [fullName, setFullName] = useState("")
  const [password, setPassword] = useState("")
  const [confirmPassword, setConfirmPassword] = useState("")
  const [role, setRole] = useState<"user" | "operativo" | "admin">("user")
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    if (password.length < MIN_PASSWORD_LENGTH) return setError(`La password deve essere di almeno ${MIN_PASSWORD_LENGTH} caratteri`)
    if (password !== confirmPassword) return setError("Le password non coincidono")
    try {
      setLoading(true)
      const res = await fetch("/api/admin/create-user", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, fullName, password, role }),
      })
      const json = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(json.error || "Errore durante la creazione dell'utente")
      const created = email.trim().toLowerCase()
      setEmail(""); setFullName(""); setPassword(""); setConfirmPassword(""); setRole("user")
      onOpenChange(false)
      onCreated(created)
    } catch (err) {
      setError(err instanceof Error ? err.message : "Errore durante la creazione dell'utente")
    } finally {
      setLoading(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Nuovo utente</DialogTitle>
          <DialogDescription>
            L&apos;account è attivo subito, senza email di conferma: comunica tu la password iniziale alla persona.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <Alert variant="destructive">
              <AlertCircle className="h-4 w-4" />
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}
          <div className="space-y-2">
            <Label htmlFor="nu-email">Email</Label>
            <Input id="nu-email" type="email" placeholder="nome.cognome@esempio.it" value={email} onChange={e => setEmail(e.target.value)} required />
          </div>
          <div className="space-y-2">
            <Label htmlFor="nu-name">Nome e cognome <span className="text-muted-foreground">(facoltativo)</span></Label>
            <Input id="nu-name" value={fullName} onChange={e => setFullName(e.target.value)} />
          </div>
          <div className="space-y-2">
            <Label>Ruolo</Label>
            <Select value={role} onValueChange={v => setRole(v as typeof role)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="user">Utente standard (sola lettura)</SelectItem>
                <SelectItem value="operativo">Utente operativo (lettura/scrittura limitata)</SelectItem>
                <SelectItem value="admin">Admin (controllo completo)</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="nu-pw">Password iniziale</Label>
              <Input id="nu-pw" type="password" autoComplete="new-password" placeholder={`Minimo ${MIN_PASSWORD_LENGTH} caratteri`} value={password} onChange={e => setPassword(e.target.value)} required />
            </div>
            <div className="space-y-2">
              <Label htmlFor="nu-pw2">Conferma password</Label>
              <Input id="nu-pw2" type="password" autoComplete="new-password" placeholder="Ripeti la password" value={confirmPassword} onChange={e => setConfirmPassword(e.target.value)} required />
            </div>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Annulla</Button>
            <Button className="bg-blue-600 hover:bg-blue-700" type="submit" disabled={loading}>
              {loading ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Creazione…</> : "Crea utente"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
