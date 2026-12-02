// Righe di una nota di carico: se si aggiunge un materiale già presente nella nota,
// la quantità si somma alla riga esistente invece di creare un doppione.

export interface MergeableNoteLine {
    tempId: string;
    itemId: string;
    pieces: string;
    quantity: string;
    isChecked?: boolean;
}

const round2 = (n: number) => Math.round(n * 100) / 100;

// Somma due valori testuali; se uno dei due non è un numero resta l'altro
function sumText(a: string, b: string): string {
    const x = parseFloat(a);
    const y = parseFloat(b);
    if (isNaN(x)) return b;
    if (isNaN(y)) return a;
    return String(round2(x + y));
}

// Riga della nota (diversa da `exceptId`) che contiene già il materiale.
// Le righe spuntate sono già state registrate in un movimento: non si toccano.
export function findLineWithItem<L extends MergeableNoteLine>(lines: L[], itemId: string, exceptId?: string | null): L | undefined {
    return lines.find(l => l.itemId === itemId && l.tempId !== exceptId && !l.isChecked);
}

/**
 * Applica il materiale confermato dal modale alla riga `targetId`.
 * Se il materiale è già in un'altra riga modificabile, ne somma pezzi e quantità e
 * scarta la riga di partenza (`merged: true`); altrimenti compila la riga di partenza.
 */
export function applyNoteLine<L extends MergeableNoteLine>(
    lines: L[],
    targetId: string,
    itemId: string,
    fill: (line: L) => L,
    pieces: string,
    quantity: string,
): { lines: L[]; merged: boolean } {
    const existing = findLineWithItem(lines, itemId, targetId);
    if (!existing) {
        return { lines: lines.map(l => (l.tempId === targetId ? fill(l) : l)), merged: false };
    }
    return {
        lines: lines
            .filter(l => l.tempId !== targetId)
            .map(l => (l.tempId === existing.tempId
                ? { ...l, pieces: sumText(l.pieces, pieces), quantity: sumText(l.quantity, quantity) }
                : l)),
        merged: true,
    };
}
