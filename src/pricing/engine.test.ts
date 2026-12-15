import { describe, expect, it } from 'vitest';
import {
  buildQuote,
  formulaFixture,
  heroExampleInput,
  priceSelection,
  type QuoteInput,
} from './engine';

const cents = (n: number) => Math.round(n * 100);

describe('pricing engine', () => {
  it('prices the brief formula fixture at €1,809.33 incl. VAT', () => {
    const { lines, totals } = priceSelection(formulaFixture);
    const door = lines.find((l) => l.kind === 'panel' && l.panelId === 'frontDoorL');
    const blend = lines.find((l) => l.kind === 'blend');
    const bumper = lines.find((l) => l.panelId === 'frontBumper');
    const diamond = lines.find((l) => l.service === 'diamondCut');
    const aqua = lines.find((l) => l.service === 'aquaBlast');

    expect(cents(door?.total ?? 0)).toBe(31900);
    expect(cents(door?.labour ?? 0)).toBe(19250);
    expect(cents(door?.materials ?? 0)).toBe(12650);
    expect(blend?.blendTargets).toEqual(['frontWingL', 'rearDoorL']);
    expect(cents(blend?.total ?? 0)).toBe(19050);
    expect(cents(blend?.labour ?? 0)).toBe(11000);
    expect(cents(blend?.materials ?? 0)).toBe(8050);
    expect(bumper?.hours).toBe(5);
    expect(cents(bumper?.labour ?? 0)).toBe(27500);
    expect(cents(bumper?.materials ?? 0)).toBe(14650);
    expect(cents(bumper?.total ?? 0)).toBe(42150);
    expect(cents(diamond?.total ?? 0)).toBe(44000);
    expect(cents(aqua?.total ?? 0)).toBe(10000);
    expect(cents(totals.labour)).toBe(57750);
    expect(cents(totals.materials)).toBe(35350);
    expect(cents(totals.wheels)).toBe(54000);
    expect(cents(totals.subtotal)).toBe(147100);
    expect(cents(totals.vat)).toBe(33833);
    expect(cents(totals.total)).toBe(180933);
    expect(totals.hours).toBe(10.5);
  });

  it('does not show that formula as an online price', () => {
    const quote = buildQuote(formulaFixture);
    expect(quote.assessment).toBe(true);
    expect(quote.totals).toBeNull();
    expect(quote.lines).toEqual([]);
    expect(quote.reasons).toContain('full-respray');
    expect(JSON.stringify(quote.totals)).not.toContain('1809');
  });

  it('prices the small-repair hero example at €1,057.19 incl. VAT', () => {
    const quote = buildQuote(heroExampleInput);
    expect(quote.assessment).toBe(false);
    expect(cents(quote.totals?.subtotal ?? 0)).toBe(85950);
    expect(cents(quote.totals?.vat ?? 0)).toBe(19769);
    expect(cents(quote.totals?.total ?? 0)).toBe(105719);
  });

  it('hides every amount for large damage, parts, insurance and whole-car work', () => {
    const base: QuoteInput = {
      payer: 'private',
      finish: 'solid',
      panels: [{ panelId: 'frontDoorL', service: 'scratchChip', size: 'palm', blend: false }],
      wheels: null,
      wholeCar: [],
    };
    expect(buildQuote(base).assessment).toBe(false);

    const large = buildQuote({ ...base, panels: [{ ...base.panels[0], size: 'larger' }] });
    expect(large.assessment).toBe(true);
    expect(large.reasons).toContain('large');
    expect(large.totals).toBeNull();

    const parts = buildQuote({
      ...base,
      panels: [{ panelId: 'frontWingL', service: 'replacePaint', size: 'palm', blend: false }],
    });
    expect(parts.reasons).toContain('parts');
    expect(parts.totals).toBeNull();

    const insurance = buildQuote({ ...base, payer: 'insurance' });
    expect(insurance.reasons).toEqual(['insurance']);
    expect(insurance.totals).toBeNull();
    expect(JSON.stringify(insurance)).not.toMatch(/€|\bEUR\b/);

    const whole = buildQuote({ ...base, wholeCar: ['colourChange'] });
    expect(whole.reasons).toContain('whole-car');
    expect(whole.totals).toBeNull();
  });

  it('adds the plastic repair add-on to a bumper scuff and not to a door scratch', () => {
    const scuff = priceSelection({
      payer: 'private',
      finish: 'solid',
      panels: [{ panelId: 'frontBumper', service: 'bumperScuff', size: 'palm', blend: false }],
      wheels: null,
      wholeCar: [],
    });
    expect(cents(scuff.lines[0].total)).toBe(24375);
    expect(scuff.lines[0].hours).toBe(3.25);

    const scratch = priceSelection({
      payer: 'private',
      finish: 'solid',
      panels: [{ panelId: 'frontDoorL', service: 'scratchChip', size: 'coin', blend: false }],
      wheels: null,
      wholeCar: [],
    });
    expect(cents(scratch.lines[0].labour)).toBe(4400);
    expect(cents(scratch.lines[0].materials)).toBe(2000);
    expect(cents(scratch.lines[0].total)).toBe(6400);
  });

  it('skips blend into a neighbour that is already being resprayed', () => {
    const priced = priceSelection({
      payer: 'private',
      finish: 'metallic',
      panels: [
        { panelId: 'frontDoorL', service: 'smartRepair', size: 'palm', blend: true },
        { panelId: 'frontWingL', service: 'smartRepair', size: 'palm', blend: false },
      ],
      wheels: null,
      wholeCar: [],
    });
    const blend = priced.lines.find((l) => l.kind === 'blend');
    expect(blend?.blendTargets).toEqual(['rearDoorL']);
  });

  it('leaves polish independent of the finish multiplier', () => {
    const input: QuoteInput = {
      payer: 'private',
      finish: 'pearl3',
      panels: [{ panelId: 'bonnet', service: 'polish', size: 'larger', blend: false }],
      wheels: null,
      wholeCar: [],
    };
    const priced = priceSelection(input);
    expect(cents(priced.lines[0].labour)).toBe(4950);
    expect(cents(priced.lines[0].materials)).toBe(1800);
    expect(buildQuote(input).assessment).toBe(true);
  });

  it('blends only the panel across a nearby seam', () => {
    const base: QuoteInput = {
      payer: 'private',
      finish: 'metallic',
      panels: [{ panelId: 'frontDoorL', defect: 'scratch', size: 'M', marks: [{ u: 0.5, v: 0.5 }] }],
      wheels: null,
      wholeCar: [],
    };
    const centre = buildQuote(base);
    expect(centre.assessment).toBe(false);
    expect(centre.lines.some((line) => line.kind === 'blend')).toBe(false);
    expect(cents(centre.totals?.total ?? 0)).toBe(10301);

    const doorSeam = buildQuote({
      ...base,
      panels: [{ panelId: 'frontDoorL', defect: 'scratch', size: 'M', marks: [{ u: 0.04, v: 0.5 }] }],
    });
    expect(doorSeam.lines.find((line) => line.kind === 'blend')?.blendTargets).toEqual(['rearDoorL']);

    const bumperSeam = buildQuote({
      ...base,
      panels: [{ panelId: 'frontDoorL', defect: 'scratch', size: 'M', marks: [{ u: 0.96, v: 0.18 }] }],
    });
    expect(bumperSeam.lines.find((line) => line.kind === 'blend')?.blendTargets).toEqual(['frontBumper']);

    const wingSeam = buildQuote({
      ...base,
      panels: [{ panelId: 'frontDoorL', defect: 'scratch', size: 'M', marks: [{ u: 0.96, v: 0.5 }] }],
    });
    expect(wingSeam.lines.find((line) => line.kind === 'blend')?.blendTargets).toEqual(['frontWingL']);
    expect(cents(wingSeam.totals?.subtotal ?? 0)).toBe(17900);
    expect(cents(wingSeam.totals?.total ?? 0)).toBe(22017);

    const cleared = buildQuote(base);
    expect(cleared.lines.some((line) => line.kind === 'blend')).toBe(false);
  });

  it('does not price a panel until it has a mark', () => {
    const quote = buildQuote({
      payer: 'private',
      finish: 'metallic',
      panels: [{ panelId: 'frontDoorL', defect: 'scratch', size: 'M', marks: [] }],
      wheels: null,
      wholeCar: [],
    });
    expect(quote.empty).toBe(true);
    expect(quote.lines).toEqual([]);
    expect(quote.totals).toBeNull();
  });

  it('does not price a crack or an L-size mark', () => {
    const crack = buildQuote({
      payer: 'private',
      finish: 'solid',
      panels: [{ panelId: 'frontDoorL', defect: 'crack', size: 'S', marks: [{ u: 0.5, v: 0.5 }] }],
      wheels: null,
      wholeCar: [],
    });
    expect(crack.reasons).toContain('parts');
    expect(crack.totals).toBeNull();
    expect(JSON.stringify(crack)).not.toMatch(/€|\bEUR\b/);

    const large = buildQuote({
      payer: 'private',
      finish: 'solid',
      panels: [{ panelId: 'bonnet', defect: 'dent', size: 'L', marks: [{ u: 0.2, v: 0.5 }] }],
      wheels: null,
      wholeCar: [],
    });
    expect(large.reasons).toContain('large');
    expect(large.totals).toBeNull();
  });

  it('prices a bumper scuff from the defect map and skips a covered neighbour', () => {
    const scuff = buildQuote({
      payer: 'private',
      finish: 'solid',
      panels: [{ panelId: 'frontBumper', defect: 'scuff', size: 'M', marks: [{ u: 0.5, v: 0.5 }] }],
      wheels: null,
      wholeCar: [],
    });
    expect(scuff.lines[0]?.service).toBe('bumperScuff');
    expect(cents(scuff.lines[0]?.total ?? 0)).toBe(24375);

    const covered = buildQuote({
      payer: 'private',
      finish: 'metallic',
      panels: [
        { panelId: 'frontDoorL', defect: 'deepScratch', size: 'M', marks: [{ u: 0.96, v: 0.5 }] },
        { panelId: 'frontWingL', defect: 'deepScratch', size: 'M', marks: [{ u: 0.5, v: 0.5 }] },
      ],
      wheels: null,
      wholeCar: [],
    });
    const blend = covered.lines.find((line) => line.kind === 'blend' && line.panelId === 'frontDoorL');
    expect(blend).toBeUndefined();
  });
});
