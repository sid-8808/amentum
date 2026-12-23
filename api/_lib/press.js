// "Amentum in the News": news articles that mention Amentum Sports, from Google News RSS.
// "Amentum" alone is also a large US defence contractor, so an article only counts when it
// names Amentum Sports, or names Amentum alongside javelin/athletics words.
export const PRESS_FEEDS = [
  'https://news.google.com/rss/search?q=%22Amentum+Sports%22&hl=en-IN&gl=IN&ceid=IN:en',
  'https://news.google.com/rss/search?q=Amentum+javelin&hl=en-IN&gl=IN&ceid=IN:en'
];

const NAMED = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', ndash: '–', mdash: '—', rsquo: '’', lsquo: '‘', rdquo: '”', ldquo: '“', hellip: '…' };
export const decode = s => String(s || '')
  .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
  .replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e) => e[0] === '#'
    ? String.fromCodePoint(e[1].toLowerCase() === 'x' ? parseInt(e.slice(2), 16) : +e.slice(1))
    : (NAMED[e.toLowerCase()] ?? m));
const strip = s => decode(decode(s)).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
const tag = (xml, t) => (xml.match(new RegExp(`<${t}[^>]*>([\\s\\S]*?)</${t}>`)) || [])[1] || '';

const SPORT = /\b(javelin|athlet\w*|throw\w*|sports?|olympic\w*|championship\w*|athlete\w*)\b/i;
export const mentionsAmentumSports = text => /\bamentum\s+sports\b/i.test(text) || (/\bamentum\b/i.test(text) && SPORT.test(text));

export function parsePress(xmlList, { limit = 6 } = {}) {
  const seen = new Set(), out = [];
  for (const xml of xmlList) {
    for (const m of String(xml).matchAll(/<item>([\s\S]*?)<\/item>/g)) {
      const it = m[1];
      const source = strip(tag(it, 'source'));
      let title = strip(tag(it, 'title'));
      if (source && title.endsWith(' - ' + source)) title = title.slice(0, -(source.length + 3)).trim();
      const desc = strip(tag(it, 'description'));
      const link = strip(tag(it, 'link'));
      const date = new Date(strip(tag(it, 'pubDate')));
      if (!title || !/^https?:\/\//.test(link) || isNaN(date)) continue;
      if (!mentionsAmentumSports(`${title} ${desc}`)) continue;
      const key = title.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
      if (seen.has(key)) continue;
      seen.add(key);
      out.push({ title, source: source || new URL(link).hostname.replace(/^www\./, ''), url: link, date: date.toISOString() });
    }
  }
  return out.sort((a, b) => b.date.localeCompare(a.date)).slice(0, limit);
}
