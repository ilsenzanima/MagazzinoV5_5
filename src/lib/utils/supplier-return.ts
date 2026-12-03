import type { ReturnReason, ReturnStatus } from '@/lib/types';

export const RETURN_REASONS: { value: ReturnReason; label: string }[] = [
    { value: 'defective', label: 'Materiale difettoso' },
    { value: 'wrong_order', label: 'Errore d\'ordine' },
    { value: 'excess', label: 'Eccedenza' },
    { value: 'other', label: 'Altro' },
];

export const RETURN_STATUSES: { value: ReturnStatus; label: string }[] = [
    { value: 'to_ship', label: 'Da spedire' },
    { value: 'shipped', label: 'Spedito' },
    { value: 'credit_note_received', label: 'Nota di credito ricevuta' },
];

export const returnReasonLabel = (value?: string | null) =>
    RETURN_REASONS.find((r) => r.value === value)?.label ?? value ?? '';

export const returnStatusLabel = (value?: string | null) =>
    RETURN_STATUSES.find((s) => s.value === value)?.label ?? value ?? '';

const round = (n: number, d = 4) => Math.round(n * 10 ** d) / 10 ** d;
export const roundQty = (n: number) => round(n, 4);
