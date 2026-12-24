"use client"

import Link from "next/link";
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { Plus, X } from "lucide-react";
import { useMobileActions } from "@/components/layout/mobile-actions";

interface FloatingAddAction {
    // Un link oppure, in alternativa, un'azione (es. apre una finestra)
    href?: string;
    onClick?: () => void;
    label: string;
}

interface FloatingAddButtonProps {
    href?: string;
    // Al posto del link: apre ad esempio una finestra di inserimento
    onClick?: () => void;
    label?: string;
    // Più azioni: cliccando il pulsante (il + diventa una X) le voci salgono sopra di lui, una pillola per azione
    actions?: FloatingAddAction[];
    // Icona al posto del +
    icon?: ReactNode;
    // Azione pericolosa: il pulsante diventa rosso
    variant?: "danger";
    // Non piu' usato: su telefono le azioni vanno nel pannello «Azioni»
    showOnMobile?: boolean;
}

// Pulsante «aggiungi» sempre visibile in basso a destra (da PC; su telefono diventa una voce del pannello Azioni): tondo con il +,
// un solo comportamento per tutte le pagine: al clic il + diventa una X e sopra salgono le pillole delle azioni (una o più)
export function FloatingAddButton({ href, onClick, label, actions, icon, variant }: FloatingAddButtonProps) {
    // Su telefono e tablet il pulsante non c'e': le sue azioni stanno nel pannello «Azioni» della barra in basso
    useMobileActions(
        actions && actions.length > 0
            ? actions.map(a => ({ label: a.label, href: a.href, onClick: a.onClick, icon, danger: variant === "danger" }))
            : [{ label: label ?? "Nuovo", href, onClick, icon, danger: variant === "danger" }],
        // Il pulsante blu si usa da solo: le sue voci non vanno nel tasto destro
        { rightClick: false }
    );
    if (actions && actions.length > 0) {
        return <FloatingAddMenu actions={actions} icon={icon} variant={variant} />;
    }

    // Anche con una sola azione il comportamento è lo stesso: il tasto si apre (il + diventa X) e sopra sale la pillola
    return <FloatingAddMenu actions={[{ href, onClick, label: label ?? "Nuovo" }]} icon={icon} variant={variant} />;
}

const MAIN_BTN = "grid h-14 w-14 place-items-center rounded-full bg-blue-600 text-white ring-[6px] ring-white/80 shadow-[0_10px_18px_rgba(37,99,235,0.35),inset_0_2px_2px_rgba(255,255,255,0.5),inset_0_-5px_8px_rgba(0,0,0,0.25)] transition-all duration-300 hover:bg-blue-700 active:scale-95 dark:ring-white/10";

// Pulsante flottante unico (una o più azioni): il tasto tondo si apre al clic (il + ruota e diventa una X) e sopra compaiono le pillole, a cascata come nel menu da telefono
function FloatingAddMenu({ actions, icon, variant }: { actions: FloatingAddAction[]; icon?: ReactNode; variant?: "danger" }) {
    const [open, setOpen] = useState(false);
    const ref = useRef<HTMLDivElement>(null);

    useEffect(() => {
        if (!open) return;
        const onDown = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
        const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
        document.addEventListener("mousedown", onDown);
        document.addEventListener("keydown", onKey);
        return () => { document.removeEventListener("mousedown", onDown); document.removeEventListener("keydown", onKey); };
    }, [open]);

    return (
        <div ref={ref} className="fixed bottom-10 right-10 z-20 hidden lg:block">
            <div data-open={open} className="dial-wrap dial-right absolute bottom-[4.75rem] right-0 w-[17rem]" style={{ "--n": actions.length } as CSSProperties}>
                <ul className="flex flex-col-reverse gap-3">
                    {actions.map((a, i) => {
                        const inner = (
                            <>
                                <span className="dial-ico">{icon ?? <Plus />}</span>
                                <span>{a.label}</span>
                            </>
                        );
                        return (
                            <li key={a.label} className="dial-item" data-dial-danger={variant === "danger" ? "" : undefined} style={{ "--i": i } as CSSProperties}>
                                {a.href ? (
                                    <Link href={a.href} onClick={() => setOpen(false)} className="dial-pill">{inner}</Link>
                                ) : (
                                    <button type="button" className="dial-pill" onClick={() => { setOpen(false); a.onClick?.(); }}>{inner}</button>
                                )}
                            </li>
                        );
                    })}
                </ul>
            </div>
            <button
                type="button"
                onClick={() => setOpen(o => !o)}
                aria-expanded={open}
                aria-label={open ? "Chiudi le azioni" : actions.length === 1 ? actions[0].label : "Azioni"}
                className={`${variant === "danger" ? MAIN_BTN.replace("bg-blue-600", "bg-red-600").replace("hover:bg-blue-700", "hover:bg-red-700").replace("rgba(37,99,235,0.35)", "rgba(220,38,38,0.35)") : MAIN_BTN} relative`}
            >
                <span className={`absolute transition-all duration-300 ${open ? "rotate-90 scale-50 opacity-0" : "rotate-0 opacity-100"}`}>{icon ?? <Plus className="h-7 w-7" />}</span>
                <span className={`absolute transition-all duration-300 ${open ? "rotate-0 opacity-100" : "-rotate-90 scale-50 opacity-0"}`}><X className="h-7 w-7" /></span>
            </button>
        </div>
    );
}
