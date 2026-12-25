/** Reads RSS 2.0, RSS 1.0 (RDF) and Atom. Anything that is not a proper item is skipped. */
export interface RawItem { title: string; link: string; guid: string; published: number }

const clean = (s: string | null | undefined, n: number): string => (s ?? '').replace(/\s+/g, ' ').trim().slice(0, n);
const kid = (el: Element, names: string[]): Element | null => {
  for (const c of Array.from(el.children)) { const n = (c.localName || c.tagName).toLowerCase(); if (names.includes(n)) return c; }
  return null;
};
function safeLink(u: string): string {
  try { const x = new URL(u.trim()); return x.protocol === 'https:' || x.protocol === 'http:' ? x.href : ''; } catch { return ''; }
}

export function parseXml(text: string): RawItem[] {
  if (typeof text !== 'string' || text.length === 0 || text.length > 3_000_000) return [];
  const doc = new DOMParser().parseFromString(text, 'text/xml');
  if (doc.getElementsByTagName('parsererror').length > 0) return [];
  const nodes = [...Array.from(doc.getElementsByTagName('item')), ...Array.from(doc.getElementsByTagName('entry'))];
  const out: RawItem[] = [];
  for (const n of nodes) {
    const title = clean(kid(n, ['title'])?.textContent, 300);
    const l = kid(n, ['link']);
    const link = safeLink(l?.getAttribute('href') || l?.textContent || '');
    const d = kid(n, ['pubdate', 'date', 'published', 'updated']);
    const published = Date.parse((d?.textContent ?? '').trim());
    if (!title || !link || !Number.isFinite(published)) continue;
    const guid = clean(kid(n, ['guid', 'id'])?.textContent, 300) || link;
    out.push({ title, link, guid, published });
  }
  return out;
}
// yk-eof
