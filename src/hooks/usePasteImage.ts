import { useEffect, useRef } from "react";

// Permette di incollare (Ctrl+V) un'immagine copiata negli appunti.
// Se negli appunti c'e' un'immagine, la passa a "onImage" (di solito apre il ritaglio foto).
// Se invece c'e' solo testo, non fa nulla e l'incolla normale funziona come sempre.
export function usePasteImage(onImage: (file: File) => void, enabled: boolean = true) {
  // Teniamo sempre l'ultima funzione, senza ricollegare l'ascolto a ogni cambio
  const handlerRef = useRef(onImage);
  useEffect(() => {
    handlerRef.current = onImage;
  }, [onImage]);

  useEffect(() => {
    if (!enabled) return;
    const onPaste = (e: ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      for (const item of Array.from(items)) {
        if (item.kind === "file" && item.type.startsWith("image/")) {
          const file = item.getAsFile();
          if (file) {
            e.preventDefault();
            handlerRef.current(file);
            return;
          }
        }
      }
    };
    document.addEventListener("paste", onPaste);
    return () => document.removeEventListener("paste", onPaste);
  }, [enabled]);
}
