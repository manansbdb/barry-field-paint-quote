import config from '../config.json';
import { translate } from '../i18n';

/** Irish English euro amounts, for example €1,809.33. */
export function formatMoney(amount: number): string {
  return new Intl.NumberFormat('en-IE', {
    style: 'currency',
    currency: 'EUR',
  }).format(amount);
}

export function vatPercent(): number {
  return Math.round(config.vatRate * 100);
}

export interface MessageParts {
  ref: string;
  assessment: boolean;
  vehicle: string;
  plate: string;
  mileage: string;
  colour: string;
  payer: string;
  lines: string[];
  totals: string[];
  notes: string;
  customer: string;
  snapshots: number;
  photos: number;
  example: boolean;
}

export function quoteMessage(parts: MessageParts): string {
  const t = (key: string, vars?: Record<string, string | number>) => translate(key, vars);
  const lines = [
    `Barry Field Crash Repairs — ${parts.ref}`,
    parts.assessment
      ? 'NO ONLINE PRICE. We will have a look in the workshop.'
      : 'EXAMPLE QUOTE — the final price is after we see the car. Not an invoice.',
    parts.vehicle,
    `Reg: ${parts.plate}`,
    parts.mileage,
    parts.colour,
    parts.payer,
    ...parts.lines,
    ...parts.totals,
    parts.customer,
    parts.notes,
    parts.snapshots > 0 ? `${parts.snapshots} marked-panel snapshot(s) are in the PDF.` : '',
    parts.photos > 0
      ? 'Photos stay on this phone. Please attach them in this chat — the link cannot carry files.'
      : 'If you have photos of the damage, attach them in this chat.',
    parts.example && !parts.assessment ? t('quote.disclaimer', { rate: vatPercent() }) : '',
    parts.assessment ? t('contact.lead') : '',
  ].filter(Boolean);
  const text = lines.join('\n');
  return text.length > 1500 ? `${text.slice(0, 1498)}…` : text;
}

export function whatsappHref(text: string): string {
  const digits = config.whatsappNumber.replace(/\D/g, '');
  return `https://wa.me/${digits}?text=${encodeURIComponent(text)}`;
}

export function mailtoHref(text: string, subject: string): string {
  return `mailto:${config.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(text)}`;
}

export { config };
