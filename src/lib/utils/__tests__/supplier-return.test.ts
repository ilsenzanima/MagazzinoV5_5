import { RETURN_REASONS, RETURN_STATUSES, returnReasonLabel, returnStatusLabel, roundQty } from '../supplier-return';

describe('supplier-return utils', () => {
    it('traduce motivo e stato in italiano', () => {
        expect(returnReasonLabel('defective')).toBe('Materiale difettoso');
        expect(returnStatusLabel('credit_note_received')).toBe('Nota di credito ricevuta');
    });

    it('mostra il valore grezzo se sconosciuto e stringa vuota se assente', () => {
        expect(returnReasonLabel('boh')).toBe('boh');
        expect(returnStatusLabel(null)).toBe('');
    });

    it('i valori coincidono con quelli ammessi dal database', () => {
        expect(RETURN_REASONS.map(r => r.value)).toEqual(['defective', 'wrong_order', 'excess', 'other']);
        expect(RETURN_STATUSES.map(s => s.value)).toEqual(['to_ship', 'shipped', 'credit_note_received']);
    });

    it('arrotonda le quantità a 4 decimali', () => {
        expect(roundQty(1.23456789)).toBe(1.2346);
        expect(roundQty(0.1 + 0.2)).toBe(0.3);
    });
});
