// Indirizzo (#ancora) di un titolo: minuscolo, senza accenti ne' segni
export function headingId(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
}

// Rende unica un'ancora gia' usata nella stessa pagina: "titolo", "titolo-2", "titolo-3"...
export function uniqueId(id: string, seen: Map<string, number>): string {
  const n = (seen.get(id) ?? 0) + 1
  seen.set(id, n)
  return n === 1 ? id : `${id}-${n}`
}
