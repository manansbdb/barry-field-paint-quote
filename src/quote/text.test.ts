import { describe, expect, it } from 'vitest';
import { buildQuote } from '../pricing/engine';
import { quoteMessage } from './text';

describe('quote message', () => {
  it('includes the plate and a total for a small private repair', () => {
    const quote = buildQuote({
      payer: 'private',
      finish: 'metallic',
      panels: [{ panelId: 'frontDoorL', defect: 'scratch', size: 'M', marks: [{ u: 0.96, v: 0.5 }] }],
      wheels: null,
      wholeCar: [],
    });
    const text = quoteMessage({
      ref: 'BF-2512-0101',
      assessment: false,
      vehicle: '2019 Volkswagen Golf (Hatchback)',
      plate: '231-C-12345',
      mileage: '42000 km',
      colour: 'Red · Metallic · LA3H',
      payer: 'Private',
      lines: ['1. Front door (left) — scratch'],
      totals: ['Total incl. VAT: €220.17'],
      notes: '',
      customer: 'Seán Murphy · +353871234567',
      snapshots: 1,
      photos: 1,
      example: true,
    });
    expect(quote.assessment).toBe(false);
    expect(text).toContain('231-C-12345');
    expect(text).toContain('€220.17');
    expect(text.toLowerCase()).toContain('snapshot');
    expect(text.toLowerCase()).toContain('attach');
    expect(text.length).toBeLessThanOrEqual(1500);
  });

  it('omits prices for an insurance assessment', () => {
    const text = quoteMessage({
      ref: 'BF-2512-0102',
      assessment: true,
      vehicle: '2019 Volkswagen Golf',
      plate: '191-C-4821',
      mileage: '',
      colour: 'Blue',
      payer: 'Insurance claim',
      lines: ['Front door (left): crack — in-person assessment'],
      totals: [],
      notes: '',
      customer: 'Ana',
      snapshots: 0,
      photos: 2,
      example: true,
    });
    expect(text).toContain('191-C-4821');
    expect(text).not.toMatch(/€|\bEUR\b/);
    expect(text).toContain('NO ONLINE PRICE');
  });
});
