/**
 * Irish registration plates, post-1987.
 * 2013+: YY + half-year 1 or 2 + county letters + serial, e.g. 231-C-12345.
 * Earlier: YY + county + serial, e.g. 07-D-1234 or 12-CE-12345.
 * Anything else is kept as free text. Recognition never blocks the quote.
 */
const COUNTIES = new Set([
  'C', 'CE', 'CN', 'CW', 'D', 'DL', 'G', 'KE', 'KK', 'KY', 'L', 'LD', 'LH', 'LK', 'LM', 'LS',
  'MH', 'MN', 'MO', 'OY', 'RN', 'SO', 'T', 'TN', 'TS', 'W', 'WD', 'WH', 'WW', 'WX',
]);

export interface PlateRead {
  recognized: boolean;
  formatted: string | null;
  display: string;
}

export function readIrishPlate(raw: string): PlateRead {
  const display = raw.trim();
  const compact = display.toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (!compact) return { recognized: false, formatted: null, display: '' };

  const modern = compact.match(/^(\d{2})([12])([A-Z]{1,2})(\d{1,6})$/);
  if (modern && COUNTIES.has(modern[3])) {
    const formatted = `${modern[1]}${modern[2]}-${modern[3]}-${modern[4]}`;
    return { recognized: true, formatted, display: formatted };
  }

  const legacy = compact.match(/^(\d{2})([A-Z]{1,2})(\d{1,6})$/);
  if (legacy && COUNTIES.has(legacy[2])) {
    const formatted = `${legacy[1]}-${legacy[2]}-${legacy[3]}`;
    return { recognized: true, formatted, display: formatted };
  }

  return { recognized: false, formatted: null, display };
}
