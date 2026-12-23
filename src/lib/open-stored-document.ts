import { supabase } from "@/lib/supabase"

// Apre in una nuova scheda un documento caricato (file su Drive, oppure file nell'archivio con indirizzo firmato)
export async function openStoredDocument(url: string) {
  if (!url.includes("/")) {
    window.open(`/api/drive/download?fileId=${encodeURIComponent(url)}&fileName=documento.pdf`, "_blank")
    return
  }
  try {
    const path = url.split("/public/documents/")[1]
    if (!path) { window.open(url, "_blank"); return }
    const { data, error } = await supabase.storage.from("documents").createSignedUrl(path, 3600)
    if (error || !data?.signedUrl) { window.open(url, "_blank"); return }
    window.open(data.signedUrl, "_blank")
  } catch {
    window.open(url, "_blank")
  }
}
