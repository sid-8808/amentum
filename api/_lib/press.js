// "Amentum in the News": news articles that mention Amentum Sports, from Google News RSS.
// "Amentum" alone is also a large US defence contractor, so an article only counts when it
// names Amentum Sports, or names Amentum alongside javelin/athletics words.
export const PRESS_FEEDS = [
  'https://news.google.com/rss/search?q=%22Amentum+Sports%22&hl=en-IN&gl=IN&ceid=IN:en',
  'https://news.google.com/rss/search?q=Amentum+javelin&hl=en-IN&gl=IN&ceid=IN:en'
];

// Articles known to mention Amentum Sports (checked by hand). Always shown, merged with the live feed.
// Add new ones here: title as published, publisher, link, publish date (YYYY-MM-DD).
export const FEATURED = [
  { title: 'Academies, equipment sellers, all point to javelin surge after Neeraj Chopra gold', source: 'The Indian Express', url: 'https://indianexpress.com/article/sports/sport-others/javelin-surge-academies-equipment-sellers-neeraj-chopra-gold-7546900/', date: '2021-10-01' },
  { title: "Humble beginnings: How a bamboo patch carved javelin thrower Rohit Yadav's path", source: 'ESPN', url: 'https://www.espn.in/olympics/story/_/id/26556735/how-bamboo-patch-carved-u-18-national-record-holding-javelin-thrower-rohit-yadav-path', date: '2019-04-19' },
  { title: 'Ban taken in stride, Rohit Yadav finds his range again', source: 'The New Indian Express', url: 'https://www.newindianexpress.com/sport/sports-news/2019/Apr/17/ban-taken-in-stride-rohit-finds-his-range-again-1965374.html', date: '2019-04-17' },
  { title: 'Rohit Yadav: Training abroad on the cards', source: 'Shyam G Menon', url: 'https://shyamgopan.com/2018/08/01/rohit-yadav-training-abroad-on-the-cards/', date: '2018-08-01' }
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

export function parsePress(xmlList, { limit = 8, featured = FEATURED } = {}) {
  const seen = new Set(), out = [];
  const keyOf = t => t.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  for (const f of featured) { seen.add(keyOf(f.title)); seen.add(f.url); out.push({ ...f, date: new Date(f.date + 'T00:00:00Z').toISOString(), featured: true }); }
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
      const key = keyOf(title);
      if (seen.has(key) || seen.has(link)) continue;
      seen.add(key); seen.add(link);
      out.push({ title, source: source || new URL(link).hostname.replace(/^www\./, ''), url: link, date: date.toISOString() });
    }
  }
  return out.sort((a, b) => b.date.localeCompare(a.date)).slice(0, limit);
}
