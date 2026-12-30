import { corpoSqm, corpoCosts, economiaCalc, documentTotals, parseNum, WorkLine } from '../calc'

const line = (o: Partial<WorkLine>): WorkLine => ({
  id: '1', documentId: 'd', kind: 'corpo', sortOrder: 0, description: '', base: null, height: null, sqm: null,
  quantity: null, unitCost: null, totalCost: null, costMode: null, persons: null, hoursEach: null, hourlyRate: null, ...o,
})

describe('lavorazioni calc', () => {
  it('mq da base e altezza, altrimenti quelli scritti', () => {
    expect(corpoSqm(line({ base: 3, height: 2.5 }))).toBe(7.5)
    expect(corpoSqm(line({ sqm: 12 }))).toBe(12)
    expect(corpoSqm(line({}))).toBeNull()
  })
  it('costo: totale da unitario e unitario da totale', () => {
    expect(corpoCosts(line({ quantity: 4, unitCost: 10, costMode: 'unit' }))).toEqual({ unit: 10, total: 40 })
    expect(corpoCosts(line({ quantity: 4, totalCost: 100, costMode: 'total' }))).toEqual({ unit: 25, total: 100 })
    expect(corpoCosts(line({ unitCost: 7, costMode: 'unit' }))).toEqual({ unit: 7, total: 7 })
  })
  it('economia: ore totali e costo', () => {
    expect(economiaCalc(line({ kind: 'economia', persons: 3, hoursEach: 8, hourlyRate: 30 }))).toEqual({ totalHours: 24, total: 720 })
  })
  it('totali documento', () => {
    const t = documentTotals([
      line({ quantity: 2, unitCost: 50, costMode: 'unit' }),
      line({ kind: 'economia', persons: 2, hoursEach: 4, hourlyRate: 25 }),
    ])
    expect(t).toEqual({ corpo: 100, economia: 200, economiaHours: 8, total: 300 })
  })
  it('parseNum', () => {
    expect(parseNum('1.234,5')).toBe(1234.5)
    expect(parseNum('12,5')).toBe(12.5)
    expect(parseNum('')).toBeNull()
  })
})
