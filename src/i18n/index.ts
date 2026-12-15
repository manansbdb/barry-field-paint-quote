import en from './en.json';

export type Pack = typeof en;

export function translate(path: string, vars?: Record<string, string | number>): string {
  const parts = path.split('.');
  let cur: unknown = en;
  for (const part of parts) {
    if (cur && typeof cur === 'object' && part in (cur as Record<string, unknown>)) {
      cur = (cur as Record<string, unknown>)[part];
    } else {
      return path;
    }
  }
  if (typeof cur !== 'string') return path;
  if (!vars) return cur;
  return cur.replace(/\{(\w+)\}/g, (_, key: string) => String(vars[key] ?? ''));
}

export function htmlLang(): string {
  return 'en-IE';
}
