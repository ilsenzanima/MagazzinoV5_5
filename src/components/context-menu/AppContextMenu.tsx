"use client"

import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react"
import { createPortal } from "react-dom"
import { usePathname, useRouter } from "next/navigation"
import { ChevronRight, Menu as MenuIcon, ArrowLeft, ArrowRight, Barcode, Boxes, Camera, Copy, CopyPlus, Languages, TriangleAlert, ExternalLink, Link2, MessageSquarePlus, MousePointerClick, RefreshCw, TextSelect } from "lucide-react"
import { describeElement, findCtxItem, findLinkHref, isCreationPath, shouldUseNativeMenu, type CtxItem } from "@/lib/context-menu/targets"
import { OPEN_CHOICE_EVENT, type OpenChoiceDetail } from "@/lib/context-menu/open-choice"
import { findRowActionsId, getPageActions, getRowActions, type PageAction } from "@/lib/context-menu/page-actions"
import { useAuth } from "@/components/auth-provider"
import { QuickAliasDialog } from "@/components/inventory/QuickAliasDialog"
import { QuickSupplierCodeDialog } from "@/components/context-menu/QuickSupplierCodeDialog"
import { ItemCodesDialog } from "@/components/inventory/ItemCodesDialog"
import { QuickItemPhotoDialog } from "@/components/context-menu/QuickItemPhotoDialog"
import { QuickItemNumberDialog, type QuickNumberField } from "@/components/context-menu/QuickItemNumberDialog"
import { notify } from "@/lib/notify"

// Evento con cui il menu chiede al pulsante «Segnala» di aprirsi (vedi FeedbackButton)
export const OPEN_FEEDBACK_EVENT = "opi:open-feedback"
// Dettaglio dell'evento: l'elemento da segnalare (assente = tutta la pagina)
export interface OpenFeedbackDetail { element?: Element | null }

const LONG_PRESS_MS = 500
const MOVE_TOLERANCE = 10

interface MenuItem {
  key: string
  label: string
  icon: ReactNode
  onSelect: () => void
  disabled?: boolean
  warn?: boolean
  group: "row" | "item" | "link" | "page" | "text" | "nav" | "report"
  // Voci annidate: si aprono di lato (sottomenu)
  submenu?: SubItem[]
}

interface SubItem { key: string; label: string; icon?: ReactNode; onSelect: () => void; disabled?: boolean; danger?: boolean }

interface MenuState {
  x: number
  y: number
  href: string | null
  item: CtxItem | null
  rowActionsId: string | null
  selection: string
  path: string
  // Elemento sotto il mouse, per «Segnala questo elemento»
  element: Element | null
  // Clic su una riga: solo la scelta «Apri» / «Apri in nuova scheda»
  choiceHref?: string
}

// Menu personalizzato del tasto destro (e della pressione lunga su telefono).
// Nei campi di testo, con Maiusc+tasto destro e nelle stampe resta il menu del browser.
export function AppContextMenu() {
  const pathname = usePathname() ?? "/"
  const router = useRouter()
  const [menu, setMenu] = useState<MenuState | null>(null)
  const [aliasTarget, setAliasTarget] = useState<{ id: string; name: string } | null>(null)
  const [codeTarget, setCodeTarget] = useState<{ id: string; name: string } | null>(null)
  const [codesTarget, setCodesTarget] = useState<{ id: string; name: string } | null>(null)
  const [photoTarget, setPhotoTarget] = useState<{ id: string; name: string; n: number } | null>(null)
  const [numberTarget, setNumberTarget] = useState<{ id: string; name: string; field: QuickNumberField } | null>(null)
  const lastOpenAt = useRef(0)
  const pathnameRef = useRef(pathname)
  useEffect(() => { pathnameRef.current = pathname }, [pathname])

  const open = useCallback((target: EventTarget | null, x: number, y: number) => {
    lastOpenAt.current = Date.now()
    setMenu({
      x,
      y,
      href: findLinkHref(target, window.location.href),
      item: findCtxItem(target),
      rowActionsId: findRowActionsId(target),
      selection: window.getSelection()?.toString().trim() ?? "",
      path: pathnameRef.current,
      element: target instanceof Element ? target : null,
    })
  }, [])

  useEffect(() => {
    // Tasto destro da mouse (su Android la pressione lunga genera lo stesso evento)
    const onContextMenu = (e: MouseEvent) => {
      if (shouldUseNativeMenu(e.target, { shiftKey: e.shiftKey, pathname: pathnameRef.current })) return
      e.preventDefault()
      open(e.target, e.clientX, e.clientY)
    }

    // Pressione lunga con il dito (iPhone/iPad non generano «contextmenu»): solo su link e righe cliccabili,
    // così sul testo semplice la selezione a mano continua a funzionare
    let timer: ReturnType<typeof setTimeout> | null = null
    let start: { x: number; y: number } | null = null
    const cancel = () => { if (timer) clearTimeout(timer); timer = null; start = null }
    const onPointerDown = (e: PointerEvent) => {
      cancel()
      if (e.pointerType !== "touch") return
      if (shouldUseNativeMenu(e.target, { pathname: pathnameRef.current })) return
      if (!findLinkHref(e.target, window.location.href) && !findCtxItem(e.target) && !findRowActionsId(e.target)) return
      start = { x: e.clientX, y: e.clientY }
      const target = e.target
      timer = setTimeout(() => {
        timer = null
        if (Date.now() - lastOpenAt.current < 800) return // l'ha già aperto «contextmenu»
        open(target, start?.x ?? 0, start?.y ?? 0)
        // il rilascio del dito non deve anche aprire la pagina
        const swallow = (ev: Event) => { ev.stopPropagation(); ev.preventDefault() }
        window.addEventListener("click", swallow, { capture: true, once: true })
        setTimeout(() => window.removeEventListener("click", swallow, true), 800)
      }, LONG_PRESS_MS)
    }
    const onPointerMove = (e: PointerEvent) => {
      if (start && Math.hypot(e.clientX - start.x, e.clientY - start.y) > MOVE_TOLERANCE) cancel()
    }

    document.addEventListener("contextmenu", onContextMenu)
    document.addEventListener("pointerdown", onPointerDown)
    document.addEventListener("pointermove", onPointerMove)
    document.addEventListener("pointerup", cancel)
    document.addEventListener("pointercancel", cancel)
    document.addEventListener("scroll", cancel, true)
    return () => {
      cancel()
      document.removeEventListener("contextmenu", onContextMenu)
      document.removeEventListener("pointerdown", onPointerDown)
      document.removeEventListener("pointermove", onPointerMove)
      document.removeEventListener("pointerup", cancel)
      document.removeEventListener("pointercancel", cancel)
      document.removeEventListener("scroll", cancel, true)
    }
  }, [open])

  // Clic su una riga che porta a un'altra pagina: scelta tra stessa scheda e nuova scheda
  useEffect(() => {
    const onChoice = (e: Event) => {
      const { x, y, href } = (e as CustomEvent<OpenChoiceDetail>).detail
      const compact = window.matchMedia("(pointer: coarse)").matches || window.innerWidth < 768
      // Su telefono niente scelta (nuove schede con l'app installata danno problemi); mentre si crea qualcosa solo nuova scheda
      if (isCreationPath(pathnameRef.current)) { window.open(href, "_blank", "noopener,noreferrer"); return }
      if (compact) { router.push(href); return }
      lastOpenAt.current = Date.now()
      setMenu({ x, y, href: null, item: null, rowActionsId: null, selection: "", path: pathnameRef.current, element: null, choiceHref: href })
    }
    window.addEventListener(OPEN_CHOICE_EVENT, onChoice)
    return () => window.removeEventListener(OPEN_CHOICE_EVENT, onChoice)
  }, [router])

  // Se si cambia pagina il menu aperto sparisce
  return (
    <>
      {menu && menu.path === pathname && createPortal(
        <MenuView
          menu={menu}
          onClose={() => setMenu(null)}
          router={router}
          onAlias={setAliasTarget}
          onCode={setCodeTarget}
          onCodes={setCodesTarget}
          onPhoto={(item) => setPhotoTarget({ id: item.id, name: item.name, n: Date.now() })}
          onNumber={(item, field) => setNumberTarget({ id: item.id, name: item.name, field })}
        />,
        document.body,
      )}
      <QuickAliasDialog item={aliasTarget} onClose={() => setAliasTarget(null)} />
      <QuickSupplierCodeDialog item={codeTarget} onClose={() => setCodeTarget(null)} />
      <ItemCodesDialog item={codesTarget} onClose={() => setCodesTarget(null)} />
      <QuickItemPhotoDialog target={photoTarget} onClose={() => setPhotoTarget(null)} />
      <QuickItemNumberDialog target={numberTarget} onClose={() => setNumberTarget(null)} />
    </>
  )
}

interface MenuViewProps {
  menu: MenuState
  onClose: () => void
  router: ReturnType<typeof useRouter>
  onAlias: (item: { id: string; name: string }) => void
  onCode: (item: { id: string; name: string }) => void
  onPhoto: (item: { id: string; name: string }) => void
  onCodes: (item: { id: string; name: string }) => void
  onNumber: (item: CtxItem, field: QuickNumberField) => void
}

function MenuView({ menu, onClose, router, onAlias, onCode, onPhoto, onCodes, onNumber }: MenuViewProps) {
  const { userRole } = useAuth()
  const canEditItems = userRole === "admin" || userRole === "operativo"
  const ref = useRef<HTMLDivElement>(null)
  const [pos, setPos] = useState({ left: menu.x, top: menu.y })
  const [active, setActive] = useState(0)
  const [openSub, setOpenSub] = useState<string | null>(null)
  const subRef = useRef<HTMLDivElement>(null)
  const [subShift, setSubShift] = useState({ flip: false, dy: 0 })

  const copy = async (text: string, ok: string) => {
    try {
      await navigator.clipboard.writeText(text)
      notify.success(ok)
    } catch {
      notify.error("Non sono riuscito a copiare")
    }
  }

  const internalPath = (href: string) => {
    const u = new URL(href)
    return u.origin === window.location.origin ? u.pathname + u.search + u.hash : null
  }

  const pathname = usePathname() ?? "/"
  const canReport = !(pathname === "/notes" || pathname.startsWith("/notes/"))
  // Mentre si crea o modifica qualcosa niente può aprirsi nella stessa pagina: si perderebbe il lavoro in corso
  const creating = isCreationPath(pathname)
  const items: MenuItem[] = []
  // Azioni della riga (le stesse del pulsante «Azioni» di riga, più «Modifica» dove esiste). In nuova scheda se hanno un indirizzo.
  // Su telefono (dito o schermo stretto) niente nuove schede: servono solo le voci utili alla riga
  const compact = typeof window !== "undefined" && (window.matchMedia("(pointer: coarse)").matches || window.innerWidth < 768)
  const rowActions = (creating ? [] : getRowActions(menu.rowActionsId, menu.element)).filter(a => !(compact && a.desktopOnly))
  const runAction = (a: PageAction) => {
    if (a.href) {
      if (a.newTab && !(compact && !creating)) window.open(a.href, "_blank", "noopener,noreferrer")
      else { const p = internalPath(new URL(a.href, window.location.href).toString()); if (p) router.push(p); else window.location.assign(a.href) }
    } else a.onClick?.()
  }
  if (rowActions.length > 0) {
    const subNames = Array.from(new Set(rowActions.filter(a => a.submenu).map(a => a.submenu!)))
    const plain = rowActions.filter(a => !a.submenu)
    const sorted = [...plain.filter(a => !a.danger), ...plain.filter(a => a.danger)]
    const mapped = sorted.map(a => ({ key: `row-${a.label}`, label: a.label, icon: a.icon, disabled: a.disabled, danger: a.danger, onSelect: () => runAction(a) }))
    if (mapped.length > 10) {
      items.push({ key: "row-actions", group: "row", label: "Azioni", icon: <MenuIcon className="h-4 w-4" />, onSelect: () => {}, submenu: mapped })
    } else {
      mapped.forEach(m => items.push({ key: m.key, group: "row", label: m.label, icon: m.icon, disabled: m.disabled, warn: false, onSelect: m.onSelect }))
    }
    subNames.forEach(name => items.push({
      key: `row-sub-${name}`, group: "row", label: name, icon: <MenuIcon className="h-4 w-4" />, onSelect: () => {},
      submenu: rowActions.filter(a => a.submenu === name).map(a => ({ key: `${name}-${a.label}`, label: a.current ? `${a.label} ✓` : a.label, icon: a.icon, disabled: a.disabled || a.current, danger: a.danger, onSelect: () => runAction(a) })),
    }))
  }
  if (menu.item) {
    const it = menu.item
    if (canEditItems) {
      // «Alias» non va ripetuto se la riga ha già la sua voce (es. «Aggiungi alias» nell'elenco articoli)
      const aliasInRow = rowActions.some(a => /alias/i.test(a.label))
      items.push(
        ...(aliasInRow ? [] : [{ key: "alias", group: "item" as const, label: "Alias", icon: <Languages className="h-4 w-4" />, onSelect: () => onAlias({ id: it.id, name: it.name }) }]),
        { key: "supplier-code", group: "item", label: "Aggiungi codice produttore", icon: <Barcode className="h-4 w-4" />, onSelect: () => onCode({ id: it.id, name: it.name }) },
        // «Aggiungi/aggiorna foto»: solo nella pagina Inventario
        ...(pathname === "/inventory" ? [{ key: "photo", group: "item" as const, label: "Aggiungi/aggiorna foto", icon: <Camera className="h-4 w-4" />, onSelect: () => onPhoto({ id: it.id, name: it.name }) }] : []),
        { key: "min-stock", group: "item", label: "Scorta minima", icon: <TriangleAlert className="h-4 w-4" />, onSelect: () => onNumber(it, "minStock") },
        { key: "variant", group: "item", label: "Crea variante / modello", icon: <CopyPlus className="h-4 w-4" />, onSelect: () => { const u = `/inventory/new?cloneId=${it.id}`; if (compact && !creating) router.push(u); else window.open(u, "_blank", "noopener,noreferrer") } },
        { key: "pack", group: "item", label: "Pezzi per scatola", icon: <Boxes className="h-4 w-4" />, onSelect: () => onNumber(it, "packQuantity") },
      )
    }
    // «Visualizza codici»: solo nella pagina Inventario, per tutti
    if (pathname === "/inventory") {
      items.push({ key: "codes", group: "item", label: "Visualizza codici", icon: <Barcode className="h-4 w-4" />, onSelect: () => onCodes({ id: it.id, name: it.name }) })
    }
    // Sempre in nuova scheda: aprirla nella stessa pagina farebbe perdere i dati di una bolla o di un'analisi in corso
    items.push(
      { key: "item-tab", group: "item", label: compact && !creating ? "Apri scheda articolo" : "Apri scheda articolo in nuova scheda", icon: <ExternalLink className="h-4 w-4" />, onSelect: () => { if (compact && !creating) router.push(`/inventory/${it.id}`); else window.open(`/inventory/${it.id}`, "_blank", "noopener,noreferrer") } },
      ...(it.code ? [{ key: "item-code", group: "item" as const, label: "Copia codice", icon: <Copy className="h-4 w-4" />, onSelect: () => { void copy(it.code!, "Codice copiato") } }] : []),
      ...(it.name ? [{ key: "item-name", group: "item" as const, label: "Copia nome", icon: <Copy className="h-4 w-4" />, onSelect: () => { void copy(it.name, "Nome copiato") } }] : []),
    )
  }
  if (menu.href) {
    const href = menu.href
    items.push(
      ...(creating ? [] : [{ key: "open", group: "link" as const, label: "Apri", icon: <MousePointerClick className="h-4 w-4" />, onSelect: () => { const p = internalPath(href); if (p) router.push(p); else window.location.assign(href) } }]),
      // Su telefono niente «nuova scheda» (con il sito installato come app darebbe problemi)
      ...(compact ? [] : [{ key: "open-tab", group: "link" as const, label: "Apri in nuova scheda", icon: <ExternalLink className="h-4 w-4" />, onSelect: () => { window.open(href, "_blank", "noopener,noreferrer") } }]),
      { key: "copy-link", group: "link", label: "Copia indirizzo", icon: <Link2 className="h-4 w-4" />, onSelect: () => { void copy(href, "Indirizzo copiato") } },
    )
  }
  // Le azioni del pulsante «Azioni» della pagina, con le stesse voci (non mentre si crea qualcosa)
  const pageActions = creating ? [] : getPageActions()
  const toSub = (a: PageAction) => ({
    key: a.label, label: a.current ? `${a.label} ✓` : a.label, icon: a.icon, disabled: a.disabled || a.current, danger: a.danger,
    onSelect: () => runAction(a),
  })
  pageActions.filter(a => a.topLevel && !a.submenu).forEach(a => items.push({ key: `page-${a.label}`, group: "page", label: a.label, icon: a.icon, disabled: a.disabled, onSelect: () => runAction(a) }))
  Array.from(new Set(pageActions.filter(a => a.submenu).map(a => a.submenu!))).forEach(name => {
    items.push({ key: `page-sub-${name}`, group: "page", label: name, icon: <MenuIcon className="h-4 w-4" />, onSelect: () => {}, submenu: pageActions.filter(a => a.submenu === name).map(toSub) })
  })
  const plainActions = pageActions.filter(a => !a.submenu && !a.topLevel)
  if (plainActions.length > 0) {
    const sorted = [...plainActions.filter(a => !a.danger), ...plainActions.filter(a => a.danger)]
    items.push({
      key: "page-actions", group: "page", label: "Azioni della pagina", icon: <MenuIcon className="h-4 w-4" />, onSelect: () => {},
      submenu: sorted.map(toSub),
    })
  }
  items.push(
    { key: "copy", group: "text", label: "Copia", icon: <Copy className="h-4 w-4" />, disabled: !menu.selection, onSelect: () => { void copy(menu.selection, "Testo copiato") } },
    { key: "select-all", group: "text", label: "Seleziona tutto", icon: <TextSelect className="h-4 w-4" />, onSelect: () => { window.getSelection()?.selectAllChildren(document.body) } },
    ...(creating ? [] : [{ key: "back", group: "nav" as const, label: "Indietro", icon: <ArrowLeft className="h-4 w-4" />, onSelect: () => window.history.back() },
    { key: "forward", group: "nav" as const, label: "Avanti", icon: <ArrowRight className="h-4 w-4" />, onSelect: () => window.history.forward() },
    { key: "reload", group: "nav" as const, label: "Ricarica", icon: <RefreshCw className="h-4 w-4" />, onSelect: () => window.location.reload() }]),
  )
  if (canReport) {
    // Se sotto il mouse c'è un elemento vero (pulsante, riga, cella...) la segnalazione parte da lui, non da tutta la pagina
    const reportable = describeElement(menu.element) ? menu.element : null
    items.push({
      key: "report", group: "report", warn: true,
      label: reportable ? "Segnala questo elemento" : "Segnala",
      icon: <MessageSquarePlus className="h-4 w-4" />,
      onSelect: () => window.dispatchEvent(new CustomEvent<OpenFeedbackDetail>(OPEN_FEEDBACK_EVENT, { detail: { element: reportable } })),
    })
  }
  if (menu.choiceHref) {
    const href = menu.choiceHref
    items.length = 0
    items.push(
      { key: "choice-open", group: "link", label: "Apri", icon: <MousePointerClick className="h-4 w-4" />, onSelect: () => router.push(href) },
      { key: "choice-tab", group: "link", label: "Apri in nuova scheda", icon: <ExternalLink className="h-4 w-4" />, onSelect: () => { window.open(href, "_blank", "noopener,noreferrer") } },
    )
  }
  // Una linea di separazione tra un gruppo e l'altro: articolo | link | testo | navigazione | segnala
  const separatorBefore = new Set(items.filter((it, i) => i > 0 && items[i - 1].group !== it.group).map(it => it.key))

  // Tiene il menu dentro lo schermo
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const { width, height } = el.getBoundingClientRect()
    setPos({
      left: Math.max(4, Math.min(menu.x, window.innerWidth - width - 4)),
      top: Math.max(4, Math.min(menu.y, window.innerHeight - height - 4)),
    })
    el.focus({ preventScroll: true })
  }, [menu.x, menu.y])

  // Il sottomenu si apre a destra; se non c'è spazio passa a sinistra o sale
  useLayoutEffect(() => {
    const el = subRef.current
    if (!el || !openSub) return
    const r = el.getBoundingClientRect()
    const flip = r.right > window.innerWidth - 4
    const dy = Math.min(0, window.innerHeight - 4 - r.bottom)
    setSubShift(prev => (prev.flip === flip && prev.dy === dy ? prev : { flip, dy }))
  }, [openSub])

  useEffect(() => {
    const close = () => onClose()
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") { e.preventDefault(); onClose(); return }
      const enabled = items.map((it, i) => (it.disabled ? -1 : i)).filter(i => i >= 0)
      const at = enabled.indexOf(active)
      if (e.key === "ArrowDown") { e.preventDefault(); setActive(enabled[(at + 1) % enabled.length]) }
      else if (e.key === "ArrowUp") { e.preventDefault(); setActive(enabled[(at - 1 + enabled.length) % enabled.length]) }
      else if (e.key === "ArrowRight") { const it = items[active]; if (it?.submenu) { e.preventDefault(); setOpenSub(it.key) } }
      else if (e.key === "ArrowLeft") { e.preventDefault(); setOpenSub(null) }
      else if (e.key === "Enter") {
        e.preventDefault()
        const it = items[active]
        if (it?.submenu) setOpenSub(openSub === it.key ? null : it.key)
        else if (it && !it.disabled) { onClose(); it.onSelect() }
      }
    }
    // Un clic fuori, uno scorrimento o un ridimensionamento chiudono il menu
    const onOutside = (e: Event) => { if (!ref.current?.contains(e.target as Node)) onClose() }
    document.addEventListener("pointerdown", onOutside, true)
    document.addEventListener("contextmenu", onOutside, true)
    document.addEventListener("keydown", onKey, true)
    window.addEventListener("resize", close)
    window.addEventListener("blur", close)
    document.addEventListener("scroll", close, true)
    return () => {
      document.removeEventListener("pointerdown", onOutside, true)
      document.removeEventListener("contextmenu", onOutside, true)
      document.removeEventListener("keydown", onKey, true)
      window.removeEventListener("resize", close)
      window.removeEventListener("blur", close)
      document.removeEventListener("scroll", close, true)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, onClose, openSub])

  return (
    <div
      ref={ref}
      role="menu"
      tabIndex={-1}
      // pointer-events e fermata della propagazione: serve quando il menu si apre sopra una finestra (dialog) di Radix,
      // che altrimenti lo considererebbe un clic «fuori» e si chiuderebbe
      style={{ position: "fixed", left: pos.left, top: pos.top, pointerEvents: "auto" }}
      onPointerDown={e => e.stopPropagation()}
      onContextMenu={e => e.preventDefault()}
      className="z-[200] min-w-52 max-w-[calc(100vw-8px)] rounded-md border bg-popover p-1 text-sm text-popover-foreground shadow-lg outline-none print:hidden"
    >
      {items.map((it, i) => (
        <div key={it.key} className="relative">
          {separatorBefore.has(it.key) && <div className="-mx-1 my-1 h-px bg-border" />}
          <button
            type="button"
            role="menuitem"
            aria-haspopup={it.submenu ? "menu" : undefined}
            aria-expanded={it.submenu ? openSub === it.key : undefined}
            disabled={it.disabled}
            onMouseEnter={() => { if (it.disabled) return; setActive(i); setOpenSub(it.submenu ? it.key : null) }}
            onClick={() => { if (it.submenu) { setOpenSub(openSub === it.key ? null : it.key); return } onClose(); it.onSelect() }}
            className={`flex w-full items-center gap-2 rounded-sm px-2 py-2 text-left sm:py-1.5 disabled:pointer-events-none disabled:opacity-40 ${i === active ? "bg-accent text-accent-foreground" : ""}`}
          >
            <span className={it.warn ? "text-amber-500" : "text-muted-foreground"}>{it.icon}</span>
            <span className="flex-1">{it.label}</span>
            {it.submenu && <ChevronRight className="h-4 w-4 text-muted-foreground" />}
          </button>
          {it.submenu && openSub === it.key && (
            <div
              ref={subRef}
              role="menu"
              style={{ top: subShift.dy }}
              className={`absolute z-10 max-h-[70vh] min-w-52 overflow-y-auto rounded-md border bg-popover p-1 shadow-lg ${subShift.flip ? "right-full mr-1" : "left-full ml-1"}`}
            >
              {it.submenu.map(sub => (
                <button
                  key={sub.key}
                  type="button"
                  role="menuitem"
                  disabled={sub.disabled}
                  onClick={() => { onClose(); sub.onSelect() }}
                  className={`flex w-full items-center gap-2 rounded-sm px-2 py-2 text-left hover:bg-accent hover:text-accent-foreground sm:py-1.5 disabled:pointer-events-none disabled:opacity-40 ${sub.danger ? "text-red-600" : ""}`}
                >
                  <span className={`flex h-4 w-4 items-center justify-center [&_svg]:h-4 [&_svg]:w-4 ${sub.danger ? "" : "text-muted-foreground"}`}>{sub.icon}</span>
                  {sub.label}
                </button>
              ))}
            </div>
          )}
        </div>
      ))}
    </div>
  )
}
