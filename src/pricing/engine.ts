import shopConfig from '../config.json';
import pricingJson from '../../public/pricing.json';
import { neighboursForMarks } from './edges';

export type Finish = 'solid' | 'metallic' | 'pearl3' | 'matte';
export type SizeKey = 'coin' | 'palm' | 'larger';
export type MarkSize = 'S' | 'M' | 'L';
export type RawSize = SizeKey | MarkSize;
export type Payer = 'private' | 'insurance';
export type AssessmentReason = 'insurance' | 'large' | 'parts' | 'full-respray' | 'whole-car';

export interface PanelDef {
  size: number;
  plastic?: boolean;
}

export interface ServiceDef {
  hours: number;
  materials: number;
  finishIndependent?: boolean;
  partsOnRequest?: boolean;
  label?: { en: string; pt: string };
}

export interface PricingTable {
  vatRate: number;
  labourRatePerHour: number;
  estimateRangePercent: number;
  blendDistance?: number;
  markSizes?: Record<string, SizeKey>;
  defects?: Record<string, { service: string; bumperService?: string; online?: boolean; reason?: AssessmentReason }>;
  _onlineQuote?: {
    services: string[];
    sizes: string[];
    assessmentServices: string[];
  };
  finishMultipliers: Record<string, number>;
  panels: Record<string, PanelDef>;
  adjacency: Record<string, string[]>;
  panelServices: Record<string, ServiceDef>;
  damageSizeMultipliers: {
    coin: number;
    palm: number;
    larger: number;
    _appliesTo: string[];
  };
  addOns: {
    plasticRepair: { hours: number; materials: number };
    blendPerAdjacentPanel: { hours: number; materials: number };
  };
  wheels: {
    perWheel: Record<string, { flat: number; addOn?: boolean }>;
  };
  wholeCar: Record<string, { assessmentOnly?: boolean; from?: number; flat?: number }>;
}

export interface PanelInput {
  panelId: string;
  service?: string;
  defect?: string;
  size: RawSize;
  /** Used when `marks` is omitted (formula fixtures). Marks replace this flag. */
  blend?: boolean;
  marks?: { u: number; v: number }[];
}

export interface WheelInput {
  count: number;
  service: 'kerbRepairPaint' | 'diamondCut';
  customColour: boolean;
  aquaBlast: boolean;
}

export interface QuoteInput {
  payer: Payer | '';
  finish: Finish;
  panels: PanelInput[];
  wheels: WheelInput | null;
  wholeCar: string[];
}

export type LineKind = 'panel' | 'blend' | 'wheel' | 'wheelAddon';

export interface PricedLine {
  kind: LineKind;
  panelId?: string;
  service: string;
  hours: number;
  labour: number;
  materials: number;
  parts: number;
  total: number;
  blendTargets?: string[];
  count?: number;
  size?: SizeKey;
}

export interface WorkItem {
  panelId?: string;
  service: string;
  defect?: string;
  size?: RawSize;
  count?: number;
}

export interface BlendNote {
  panelId: string;
  neighbours: string[];
}

export interface QuoteTotals {
  hours: number;
  labour: number;
  materials: number;
  wheels: number;
  subtotal: number;
  vat: number;
  total: number;
  low: number;
  high: number;
}

export interface QuoteResult {
  assessment: boolean;
  reasons: AssessmentReason[];
  empty: boolean;
  lines: PricedLine[];
  work: WorkItem[];
  blendNotes: BlendNote[];
  totals: QuoteTotals | null;
}

export const pricing = pricingJson as PricingTable;

const RESPray_COVERS = new Set([
  'smartRepair',
  'dentFillRespray',
  'bumperScuff',
  'fullRespray',
  'replacePaint',
]);

const PLASTIC_WITH_PANEL = new Set(['dentFillRespray', 'fullRespray', 'replacePaint']);

export function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

export function serviceOf(panel: PanelInput, table: PricingTable = pricing): string {
  if (panel.defect && table.defects?.[panel.defect]) {
    const defect = table.defects[panel.defect];
    if (defect.bumperService && /bumper/i.test(panel.panelId)) return defect.bumperService;
    return defect.service;
  }
  return panel.service ?? 'scratchChip';
}

export function normalizeSize(size: string, table: PricingTable = pricing): SizeKey {
  const mapped = table.markSizes?.[size];
  if (mapped === 'coin' || mapped === 'palm' || mapped === 'larger') return mapped;
  if (size === 'coin' || size === 'palm' || size === 'larger') return size;
  return 'palm';
}

export function blendNotesFor(input: QuoteInput, table: PricingTable = pricing): BlendNote[] {
  const distance = table.blendDistance ?? 0.15;
  const notes: BlendNote[] = [];
  for (const panel of input.panels) {
    if (!panel.marks?.length) continue;
    const neighbours = neighboursForMarks(panel.panelId, panel.marks, distance).filter((id) => id !== panel.panelId);
    if (neighbours.length) notes.push({ panelId: panel.panelId, neighbours });
  }
  return notes;
}

function eurosFromCents(cents: number): number {
  return cents / 100;
}

export function assessmentReasons(input: QuoteInput, table: PricingTable = pricing): AssessmentReason[] {
  const online = table._onlineQuote ?? {
    services: ['scratchChip', 'smartRepair', 'dentFillRespray', 'bumperScuff', 'polish'],
    sizes: ['coin', 'palm'],
    assessmentServices: ['fullRespray', 'replacePaint'],
  };
  const reasons = new Set<AssessmentReason>();
  if (input.payer === 'insurance') reasons.add('insurance');
  if (input.wholeCar.length > 0) reasons.add('whole-car');
  for (const panel of input.panels) {
    const service = serviceOf(panel, table);
    const size = normalizeSize(panel.size, table);
    const defect = panel.defect ? table.defects?.[panel.defect] : undefined;
    if (defect && defect.online === false) reasons.add(defect.reason ?? 'parts');
    if (service === 'replacePaint') reasons.add('parts');
    else if (service === 'fullRespray') reasons.add('full-respray');
    else if (online.assessmentServices.includes(service)) reasons.add('large');
    if (!online.sizes.includes(size)) reasons.add('large');
    if (!online.services.includes(service) && !online.assessmentServices.includes(service)) reasons.add('large');
  }
  return [...reasons];
}

function sizeMultiplier(service: string, size: SizeKey, table: PricingTable): number {
  if (!table.damageSizeMultipliers._appliesTo.includes(service)) return 1;
  return table.damageSizeMultipliers[size] ?? 1;
}

function finishMultiplier(service: string, finish: Finish, table: PricingTable): number {
  const def = table.panelServices[service];
  if (!def || def.finishIndependent) return 1;
  return table.finishMultipliers[finish] ?? 1;
}

/** Always prices a selection. Online gating lives in buildQuote. */
export function priceSelection(input: QuoteInput, table: PricingTable = pricing): { lines: PricedLine[]; totals: QuoteTotals } {
  const lines: PricedLine[] = [];
  const distance = table.blendDistance ?? 0.15;
  const covered = new Set(
    input.panels.filter((p) => RESPray_COVERS.has(serviceOf(p, table))).map((p) => p.panelId),
  );

  for (const panel of input.panels) {
    const service = serviceOf(panel, table);
    const size = normalizeSize(panel.size, table);
    const def = table.panels[panel.panelId];
    const svc = table.panelServices[service];
    if (!def || !svc) continue;
    const sizeMult = sizeMultiplier(service, size, table);
    const fin = finishMultiplier(service, input.finish, table);
    let labourCents = Math.round(svc.hours * def.size * sizeMult * table.labourRatePerHour * 100);
    let materialCents = Math.round(svc.materials * def.size * sizeMult * fin * 100);
    let hours = round2(svc.hours * def.size * sizeMult);

    const plastic = service === 'bumperScuff' || (def.plastic === true && PLASTIC_WITH_PANEL.has(service));
    if (plastic) {
      const add = table.addOns.plasticRepair;
      labourCents += Math.round(add.hours * table.labourRatePerHour * 100);
      materialCents += Math.round(add.materials * 100);
      hours = round2(hours + add.hours);
    }

    lines.push({
      kind: 'panel',
      panelId: panel.panelId,
      service,
      hours,
      labour: eurosFromCents(labourCents),
      materials: eurosFromCents(materialCents),
      parts: 0,
      total: eurosFromCents(labourCents + materialCents),
      size,
    });

    const neighbours = (
      panel.marks
        ? neighboursForMarks(panel.panelId, panel.marks, distance)
        : panel.blend
          ? (table.adjacency[panel.panelId] ?? [])
          : []
    ).filter((id) => !covered.has(id) && id !== panel.panelId);
    if (neighbours.length) {
      const blend = table.addOns.blendPerAdjacentPanel;
      const n = neighbours.length;
      const bLabour = Math.round(n * blend.hours * table.labourRatePerHour * 100);
      const bMat = Math.round(n * blend.materials * fin * 100);
      lines.push({
        kind: 'blend',
        panelId: panel.panelId,
        service: 'blend',
        hours: round2(n * blend.hours),
        labour: eurosFromCents(bLabour),
        materials: eurosFromCents(bMat),
        parts: 0,
        total: eurosFromCents(bLabour + bMat),
        blendTargets: neighbours,
      });
    }
  }

  if (input.wheels && input.wheels.count > 0) {
    const count = Math.min(4, Math.max(1, Math.round(input.wheels.count)));
    const wheelSvc = table.wheels.perWheel[input.wheels.service];
    if (wheelSvc) {
      const total = Math.round(wheelSvc.flat * count * 100);
      lines.push({
        kind: 'wheel',
        service: input.wheels.service,
        hours: 0,
        labour: 0,
        materials: 0,
        parts: 0,
        total: eurosFromCents(total),
        count,
      });
    }
    if (input.wheels.customColour) {
      const extra = table.wheels.perWheel.colourChange;
      const total = Math.round(extra.flat * count * 100);
      lines.push({
        kind: 'wheelAddon',
        service: 'colourChange',
        hours: 0,
        labour: 0,
        materials: 0,
        parts: 0,
        total: eurosFromCents(total),
        count,
      });
    }
    if (input.wheels.aquaBlast) {
      const aqua = table.wheels.perWheel.aquaBlast;
      const total = Math.round(aqua.flat * count * 100);
      lines.push({
        kind: 'wheelAddon',
        service: 'aquaBlast',
        hours: 0,
        labour: 0,
        materials: 0,
        parts: 0,
        total: eurosFromCents(total),
        count,
      });
    }
  }

  return { lines, totals: totalise(lines, table) };
}

export function totalise(lines: PricedLine[], table: PricingTable = pricing): QuoteTotals {
  let hoursC = 0;
  let labourC = 0;
  let materialC = 0;
  let wheelC = 0;
  let subtotalC = 0;
  for (const line of lines) {
    const totalC = Math.round(line.total * 100);
    subtotalC += totalC;
    if (line.kind === 'wheel' || line.kind === 'wheelAddon') {
      wheelC += totalC;
    } else {
      hoursC += Math.round(line.hours * 100);
      labourC += Math.round(line.labour * 100);
      materialC += Math.round(line.materials * 100);
    }
  }
  const vatC = Math.round(subtotalC * shopConfig.vatRate);
  const totalC = subtotalC + vatC;
  const pct = table.estimateRangePercent / 100;
  return {
    hours: eurosFromCents(hoursC),
    labour: eurosFromCents(labourC),
    materials: eurosFromCents(materialC),
    wheels: eurosFromCents(wheelC),
    subtotal: eurosFromCents(subtotalC),
    vat: eurosFromCents(vatC),
    total: eurosFromCents(totalC),
    low: eurosFromCents(Math.round(totalC * (1 - pct))),
    high: eurosFromCents(Math.round(totalC * (1 + pct))),
  };
}

/** A panel with an empty mark list is selected but not yet damaged, so it is not priced. */
export function onlyMarkedPanels(input: QuoteInput): QuoteInput {
  return {
    ...input,
    panels: input.panels.filter((panel) => panel.marks == null || panel.marks.length > 0),
  };
}

export function buildQuote(input: QuoteInput, table: PricingTable = pricing): QuoteResult {
  input = onlyMarkedPanels(input);
  const reasons = assessmentReasons(input, table);
  const empty = input.panels.length === 0 && !input.wheels && input.wholeCar.length === 0;
  const blendNotes = blendNotesFor(input, table);
  const work: WorkItem[] = [
    ...input.panels.map((p) => ({ panelId: p.panelId, service: serviceOf(p, table), defect: p.defect, size: p.size })),
    ...input.wholeCar.map((service) => ({ service })),
  ];
  if (input.wheels) {
    work.push({ service: input.wheels.service, count: input.wheels.count });
    if (input.wheels.aquaBlast) work.push({ service: 'aquaBlast', count: input.wheels.count });
    if (input.wheels.customColour) work.push({ service: 'colourChange', count: input.wheels.count });
  }
  if (reasons.length > 0) {
    return { assessment: true, reasons, empty, lines: [], work, blendNotes, totals: null };
  }
  if (empty) {
    return { assessment: false, reasons: [], empty: true, lines: [], work, blendNotes, totals: null };
  }
  const priced = priceSelection(input, table);
  return { assessment: false, reasons: [], empty, lines: priced.lines, work, blendNotes, totals: priced.totals };
}

/** Hero / landing example: small repairs only, so it can show an example total. */
export const heroExampleInput: QuoteInput = {
  payer: 'private',
  finish: 'metallic',
  panels: [
    { panelId: 'frontDoorL', service: 'smartRepair', size: 'palm', blend: true },
    { panelId: 'bonnet', service: 'scratchChip', size: 'palm', blend: false },
  ],
  wheels: { count: 4, service: 'diamondCut', customColour: false, aquaBlast: false },
  wholeCar: [],
};

/**
 * Formula fixture from the brief (full panel respray + bumper). This path is
 * assessment-only in the UI; the engine still has to price the shop's table.
 */
export const formulaFixture: QuoteInput = {
  payer: 'private',
  finish: 'metallic',
  panels: [
    { panelId: 'frontDoorL', service: 'fullRespray', size: 'palm', blend: true },
    { panelId: 'frontBumper', service: 'fullRespray', size: 'palm', blend: false },
  ],
  wheels: { count: 4, service: 'diamondCut', customColour: false, aquaBlast: true },
  wholeCar: [],
};
