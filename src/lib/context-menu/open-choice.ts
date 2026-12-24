// Un clic su una riga che porta a un'altra pagina: su PC chiede se aprirla qui o in una nuova scheda
// (il menu lo mostra AppContextMenu). Su telefono, o mentre si crea qualcosa, non c'è scelta (vedi AppContextMenu).
export const OPEN_CHOICE_EVENT = "opi:open-choice"

export interface OpenChoiceDetail { x: number; y: number; href: string }

export function openWithChoice(e: { clientX: number; clientY: number }, href: string) {
  window.dispatchEvent(new CustomEvent<OpenChoiceDetail>(OPEN_CHOICE_EVENT, { detail: { x: e.clientX, y: e.clientY, href } }))
}
