/** Official central bank feeds. Every address below was opened and read while building this. */
export interface Source { id: string; name: string; org: string; currency: string; url: string; format: string; note: string }

export const SOURCES: readonly Source[] = [
  { id: 'fed-monetary', name: 'Federal Reserve: monetary policy', org: 'Federal Reserve Board', currency: 'USD', url: 'https://www.federalreserve.gov/feeds/press_monetary.xml', format: 'RSS 2.0', note: 'Rate decisions and FOMC statements.' },
  { id: 'fed-other', name: 'Federal Reserve: announcements', org: 'Federal Reserve Board', currency: 'USD', url: 'https://www.federalreserve.gov/feeds/press_other.xml', format: 'RSS 2.0', note: 'Other Board announcements.' },
  { id: 'fed-speeches', name: 'Federal Reserve: speeches and testimony', org: 'Federal Reserve Board', currency: 'USD', url: 'https://www.federalreserve.gov/feeds/speeches_and_testimony.xml', format: 'RSS 2.0', note: 'Speeches and testimony by Fed officials.' },
  { id: 'ecb-press', name: 'European Central Bank: press', org: 'European Central Bank', currency: 'EUR', url: 'https://www.ecb.europa.eu/rss/press.xml', format: 'RSS 2.0', note: 'Press releases, decisions and statements.' },
  { id: 'boe-news', name: 'Bank of England: news', org: 'Bank of England', currency: 'GBP', url: 'https://www.bankofengland.co.uk/rss/news', format: 'RSS 2.0', note: 'News, statements and minutes.' },
  { id: 'rba-media', name: 'Reserve Bank of Australia: media releases', org: 'Reserve Bank of Australia', currency: 'AUD', url: 'https://www.rba.gov.au/rss/rss-cb-media-releases.xml', format: 'RDF (RSS 1.0)', note: 'Media releases. This feed holds very few items.' },
];

export const sourceById = (id: string): Source | undefined => SOURCES.find((s) => s.id === id);
// yk-eof
