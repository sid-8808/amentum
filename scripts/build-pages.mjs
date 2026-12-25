// Generates a real HTML file for every page so search engines see each page on its own:
//   /index.html, /shop/index.html, /arena/index.html, /insights/index.html
// plus /sitemap.xml and /robots.txt.
//
// Source of truth is src/index.html (edit that; index.html and the page folders are generated).
// Run it after every change to src/index.html, css or js, and commit the output:
//   node scripts/build-pages.mjs
// (Vercel serves the committed files as-is; there is no build step.)
// Set SITE_URL when the site moves to its final domain, e.g. https://www.amentums.com
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const SITE = (process.env.SITE_URL || 'https://amentum-website.vercel.app').replace(/\/$/, '');
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
const esc = s => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
const abs = u => (u.startsWith('http') ? u : SITE + (u.startsWith('/') ? u : '/' + u));
const text = h => h.replace(/<br\s*\/?>/gi, ' ').replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();

const PAGES = {
  home: {
    path: '/', title: 'Amentum Sports | Buy Javelins Online in India',
    description: 'Buy javelins online from Asia\'s largest javelin store: World Athletics certified competition, training and kids javelins from ₹1,180, delivered across India.',
    image: '/images/og-amentum.jpg'
  },
  shop: {
    path: '/shop/', title: 'Javelin Shop: Competition, Training & Kids Javelins | Amentum',
    description: 'Shop 600g, 700g and 800g competition javelins, training, kids and mini javelins from ₹1,180 to ₹26,000, incl. World Athletics certified models. Pan-India delivery.',
    image: '/images/amentum-chhatrapati.jpg', crumb: 'Shop'
  },
  arena: {
    path: '/arena/', title: 'Athlete Arena: AFI Javelin Rankings & Leaderboard | Amentum Sports',
    description: "India's javelin Athlete Arena: live AFI national rankings for men, women, U20 and U18, the Amentum leaderboard and athlete profiles. Enroll to get listed.",
    image: '/images/amentum_logo.png', crumb: 'Athlete Arena', hidden: true // hidden from visitors; vercel.json redirects /arena/ home
  },
  insights: {
    path: '/insights/', title: 'Javelin News, Records & Training Tips | Amentum Sports',
    description: 'Indian javelin news and records, Neeraj Chopra and the next generation, throwing technique, injury prevention and how to choose the right javelin weight.',
    image: '/images/neeraj_chopra.jpg', crumb: 'Insights'
  }
};

const src = read('src/index.html');
if (!src.includes('<!--SEO-->') || !src.includes('<!--/SEO-->')) throw new Error('src/index.html is missing the <!--SEO--> markers');

// ---------- cache-busting versions for CSS/JS ----------
const ver = f => crypto.createHash('sha1').update(read(f)).digest('hex').slice(0, 8);
const versions = { '/css/style.css': ver('css/style.css'), '/js/main.js': ver('js/main.js') };
const withVersions = html => html.replace(/(\/css\/style\.css|\/js\/main\.js)(\?v=[0-9a-f]+)?/g, (_, f) => `${f}?v=${versions[f]}`);

// ---------- structured data ----------
const social = [...new Set([...src.matchAll(/href="(https:\/\/www\.(?:instagram|facebook|youtube)\.com\/[^"]+)"/g)].map(m => m[1]))];
const phone = (src.match(/href="tel:([^"]+)"/) || [])[1];
const organization = {
  '@context': 'https://schema.org', '@type': ['Organization', 'SportingGoodsStore'], name: 'Amentum Sports', url: SITE + '/',
  logo: abs('/images/amentum_logo.png'), image: abs('/images/og-amentum.jpg'), sameAs: social,
  description: "Asia's largest javelin store: competition, training and kids javelins, delivered across India.",
  address: { '@type': 'PostalAddress', addressLocality: 'Indore', addressRegion: 'Madhya Pradesh', addressCountry: 'IN' },
  areaServed: 'IN', priceRange: '₹1,180 – ₹26,000',
  ...(phone ? { telephone: phone } : {}),
  ...(phone ? { contactPoint: { '@type': 'ContactPoint', telephone: phone, contactType: 'sales', areaServed: 'IN', availableLanguage: ['en', 'hi'] } } : {})
};
const website = { '@context': 'https://schema.org', '@type': 'WebSite', name: 'Amentum Sports', url: SITE + '/' };

// Extra photos per product page (the card photo and per-weight photos are added automatically).
const GALLERY = {
  'chhatrapati': ['/images/amentum-chhatrapati.jpg', '/images/purple_tip.png', '/images/Purple_grip.png'],
  'olympic-gold': ['/images/olympic_gold_a.png', '/images/olympic_gold_tip.png', '/images/GOLD.jpg'],
  'nalwa': ['/images/amentum-nalwa-700g-full.jpg', '/images/amentum-nalwa-800g-full.jpg'],
  'shakti-purple': ['/images/amentum-shakti-purple-full.jpg', '/images/amentum-shakti-purple-full-2.jpg'],
  'gold-kids': ['/images/GOLD_500_gm.png', '/images/gold_500gm_tip.png']
};

function catalog() {
  const shop = src.slice(src.indexOf('<div id="page-shop"'), src.indexOf('<!-- /page-shop -->'));
  return shop.split('<div class="prod-card"').slice(1).map(c => {
    c = c.split('<div class="shop-sec-hd"')[0];
    const href = (c.match(/data-href="\/shop\/([a-z0-9-]+)\/"/) || [])[1];
    const id = (c.match(/getPrice\('([^']+)'\)/) || [])[1];
    const cats = ((c.match(/data-cat="([^"]+)"/) || [])[1] || '').split(' ');
    const name = text((c.match(/class="prod-name">([\s\S]*?)<\/div>/) || [])[1] || '');
    const img = (c.match(/<img class="prod-img" src="([^"]+)"/) || [])[1];
    const bg = ((c.match(/class="prod-img-wrap" style="([^"]*)"/) || [])[1] || '').match(/background:([^;]+)/);
    const seriesHtml = (c.match(/class="prod-series">([\s\S]*?)<\/div>/) || [])[1] || '';
    const series = text(seriesHtml);
    const wa = /wa-badge/.test(seriesHtml);
    const segs = series.replace(/\s*WA Cert\s*$/, '').split('·').map(x => x.trim());
    const flex = (segs.find(x => /Flex$/.test(x)) || '').replace(/\s*Flex$/, '');
    const desc = text((c.match(/class="prod-desc">([\s\S]*?)<\/div>/) || [])[1] || '');
    let variants = [...c.matchAll(/<option value="(\d+)"([^>]*)>([^<]*)<\/option>/g)].map(m => ({ price: +m[1], img: (m[2].match(/data-img="([^"]+)"/) || [])[1], label: m[3].trim() }));
    if (!variants.length) {
      const label = text((c.match(/<div style="font-size:12px;color:var\(--dim\);margin-bottom:14px">([\s\S]*?)<\/div>/) || [])[1] || '');
      const price = +(((c.match(/class="prod-price"[^>]*>([^<]*)</) || [])[1] || '').replace(/[^\d]/g, ''));
      if (price) variants = [{ price, label }];
    }
    variants = variants.map(v => {
      const spec = v.label.split('—')[0].trim();
      return { ...v, spec, weight: (spec.match(/\d+\s*g\b/) || [''])[0], range: (spec.match(/\d+\s*m\b/) || [''])[0] };
    });
    return { slug: href, id, cats, name, img, bg: bg ? bg[1].trim() : '#f5f4f1', code: segs[0] && /^AM-/.test(segs[0]) ? segs[0] : '', category: segs[1] || '', flex: flex && flex !== 'N/A' ? flex : '', wa, desc, variants };
  }).filter(p => p.name && p.variants.length);
}

function products() {
  return catalog().map(p => {
    const name = p.name, img = p.img, desc = p.desc, sku = p.code;
    const prices = p.variants.map(v => v.price);
    const url = p.slug ? `${SITE}/shop/${p.slug}/` : SITE + '/shop/';
    const lo = Math.min(...prices), hi = Math.max(...prices);
    const offer = lo === hi
      ? { '@type': 'Offer', price: lo, priceCurrency: 'INR', availability: 'https://schema.org/InStock', url }
      : { '@type': 'AggregateOffer', lowPrice: lo, highPrice: hi, offerCount: prices.length, priceCurrency: 'INR', availability: 'https://schema.org/InStock', url };
    return { '@type': 'Product', name, ...(img ? { image: abs(img) } : {}), description: desc, ...(sku ? { sku } : {}), brand: { '@type': 'Brand', name: 'Amentum Sports' }, url, offers: offer };
  });
}

const breadcrumb = p => ({
  '@context': 'https://schema.org', '@type': 'BreadcrumbList',
  itemListElement: [{ '@type': 'ListItem', position: 1, name: 'Home', item: SITE + '/' }, { '@type': 'ListItem', position: 2, name: p.crumb, item: SITE + p.path }]
});

function jsonLd(key) {
  const p = PAGES[key];
  const blocks = key === 'home' ? [organization, website] : [breadcrumb(p)];
  if (key === 'shop') {
    const items = products();
    if (items.length < 5) throw new Error(`only ${items.length} products found in the shop section`);
    blocks.push({ '@context': 'https://schema.org', '@type': 'ItemList', name: 'Amentum javelins', itemListElement: items.map((it, i) => ({ '@type': 'ListItem', position: i + 1, item: it })) });
  }
  return blocks.map(b => `<script type="application/ld+json">${JSON.stringify(b).replace(/</g, '\\u003c')}</script>`).join('\n');
}

function seoHead(key, override) {
  const p = override || PAGES[key]; const url = SITE + p.path;
  return `<!--SEO-->
<title>${esc(p.title)}</title>
<meta name="description" content="${esc(p.description)}"/>
<link rel="canonical" href="${url}"/>
<meta name="robots" content="index,follow,max-image-preview:large"/>
<meta property="og:type" content="website"/>
<meta property="og:site_name" content="Amentum Sports"/>
<meta property="og:locale" content="en_IN"/>
<meta property="og:title" content="${esc(p.title)}"/>
<meta property="og:description" content="${esc(p.description)}"/>
<meta property="og:url" content="${url}"/>
<meta property="og:image" content="${abs(p.image)}"/>
<meta name="twitter:card" content="summary_large_image"/>
<meta name="twitter:title" content="${esc(p.title)}"/>
<meta name="twitter:description" content="${esc(p.description)}"/>
<meta name="twitter:image" content="${abs(p.image)}"/>
${override ? override.ld : jsonLd(key)}
<!--/SEO-->`;
}

// ---------- page variants ----------
function sectionBounds(html, key) {
  const a = html.indexOf(`<div id="page-${key}"`); const b = html.indexOf(`<!-- /page-${key} -->`);
  if (a < 0 || b < 0) throw new Error(`page-${key} section not found`);
  return [a, b];
}

function build(key) {
  let html = src.replace(/<!--SEO-->[\s\S]*?<!--\/SEO-->/, seoHead(key));
  // active page visible in the HTML itself (no JavaScript needed to see it)
  html = html.replace(/<div id="page-(home|shop|arena|insights)" class="page(?: on)?">/g, (_, k) => `<div id="page-${k}" class="page${k === key ? ' on' : ''}">`);
  // nav highlight
  html = html.replace(/<a id="nl-(home|shop|arena|insights)"(?: class="active")?/g, (_, k) => `<a id="nl-${k}"${k === key ? ' class="active"' : ''}`);
  // exactly one <h1>: the active page's title; other pages' titles become <h2>
  html = html.replace(/<(h[12]) data-h1([^>]*)>([\s\S]*?)<\/\1>/g, '<h2 data-h1$2>$3</h2>');
  const [a, b] = sectionBounds(html, key);
  const section = html.slice(a, b).replace(/<h2 data-h1([^>]*)>([\s\S]*?)<\/h2>/, '<h1 data-h1$1>$2</h1>');
  html = html.slice(0, a) + section + html.slice(b);
  // Each page carries only its own content (no hidden copies of the other pages: smaller, faster, no duplicate text).
  // Menu links to a page that isn't in this file load that page's own address (navLink / go fall back to it).
  if (!['home', 'insights'].includes(key)) {           // article pop-ups are opened only from home and insights
    const i = html.indexOf('<div class="article-overlay"'), j = html.indexOf('<!-- CHATBOT -->');
    if (i < 0 || j < 0 || j < i) throw new Error('article pop-ups / CHATBOT marker not found');
    html = html.slice(0, i) + html.slice(j);
  }
  for (const k of ['home', 'shop', 'arena', 'insights']) {
    if (k === key) continue;
    const [x, y] = sectionBounds(html, k);
    html = html.slice(0, x) + html.slice(y + `<!-- /page-${k} -->`.length);
  }
  if (!/<footer>/.test(html.slice(...sectionBounds(html, key)))) {   // the shop section has no footer of its own
    const home = src.slice(...sectionBounds(src, 'home'));
    const footer = home.slice(home.lastIndexOf('<footer>'), home.lastIndexOf('</footer>') + 9);
    const [, y] = sectionBounds(html, key);
    const close = html.lastIndexOf('</div>', y);
    html = html.slice(0, close) + footer + '\n' + html.slice(close);
  }
  if ((html.match(/<h1[\s>]/g) || []).length !== 1) throw new Error(`${key}: expected exactly one <h1>`);
  return withVersions(html);
}

// ---------- product pages: /shop/<slug>/ ----------
const inr = n => '₹' + n.toLocaleString('en-IN');
const jsStr = s => esc(JSON.stringify(s)); // safe inside an onclick="..." attribute
const ldScript = b => `<script type="application/ld+json">${JSON.stringify(b).replace(/</g, '\\u003c')}</script>`;
const between = (a, b) => { const i = src.indexOf(a), j = src.indexOf(b, i); if (i < 0 || j < 0) throw new Error(`markers not found: ${a} … ${b}`); return [i, j]; };

function productSection(p, all) {
  const gallery = [...new Set([p.img, ...p.variants.map(v => v.img), ...(GALLERY[p.slug] || [])].filter(Boolean))];
  const multi = p.variants.length > 1, v0 = p.variants[0];
  const main = v0.img || p.img;
  const thumbs = gallery.length > 1 ? `<div class="pd-thumbs">${gallery.map((g, i) => `<button type="button" class="pd-thumb${g === main ? ' on' : ''}" data-src="${esc(g)}" onclick="pdShow(this)" aria-label="Photo ${i + 1}"><img src="${esc(g)}" alt="${esc(p.name)} javelin, photo ${i + 1}" loading="lazy"></button>`).join('')}</div>` : '';
  const select = multi
    ? `<label class="variant-label" for="vs-${p.id}">Select Weight / Range</label>
        <select class="variant-select pd-select" id="vs-${p.id}" onchange="updatePrice('${p.id}',this.value)">
          ${p.variants.map(v => `<option value="${v.price}"${v.img ? ` data-img="${esc(v.img)}"` : ''}>${esc(v.label)}</option>`).join('')}
        </select>`
    : `<div class="pd-fixed">${esc(v0.spec)}</div>`;
  const facts = [['Model code', p.code], ['Category', p.category], ['Flex', p.flex], ['Certification', p.wa ? 'World Athletics certified' : '']].filter(r => r[1]);
  const hasRange = p.variants.some(v => v.range);
  const rows = p.variants.map(v => `<tr><td>${esc(v.weight || v.spec)}</td>${hasRange ? `<td>${esc(v.range || '—')}</td>` : ''}<td>${inr(v.price)}</td></tr>`).join('');
  const shared = o => o.cats.filter(c => p.cats.includes(c)).length;
  const related = all.filter(o => o.slug !== p.slug).map((o, i) => [o, i]).sort((a, b) => shared(b[0]) - shared(a[0]) || a[1] - b[1]).map(x => x[0]).slice(0, 3);
  const from = o => (o.variants.length > 1 ? 'from ' : '') + inr(Math.min(...o.variants.map(v => v.price)));
  return `<div id="page-product" class="page on">
<section class="pd-wrap" data-name="${esc(p.name)}" data-variant="${esc(multi ? '' : v0.spec)}">
  <div class="pd-crumbs" role="navigation" aria-label="Breadcrumb"><a href="/">Home</a><span>/</span><a href="/shop/">Shop</a><span>/</span><span aria-current="page">${esc(p.name)}</span></div>
  <div class="pd-grid">
    <div class="pd-gallery">
      <div class="pd-main" style="background:${esc(p.bg)}"><img class="prod-img" src="${esc(main)}" alt="${esc(p.name)} javelin" width="1200" height="800"></div>
      ${thumbs}
    </div>
    <div class="pd-info">
      <div class="prod-series">${esc([p.code, p.category].filter(Boolean).join(' · '))}${p.wa ? ' <span class="wa-badge">WA Cert</span>' : ''}</div>
      <h1 class="pd-name">${esc(p.name)}</h1>
      <p class="pd-desc">${esc(p.desc)}</p>
      ${select}
      <div class="pd-price" id="pp-${p.id}">${inr(v0.price)}</div>
      <div class="pd-actions">
        <button class="btn-buynow pd-buy" onclick="buyNow(${jsStr(p.name)},getPrice('${p.id}'),'${p.id}')">Buy Now →</button>
        <button class="btn-enquire pd-enq" onclick="pdEnquire('${p.id}')">Enquire on WhatsApp</button>
      </div>
      <ul class="pd-perks"><li>Pan-India delivery</li><li>Secure payment by Razorpay: UPI, cards, net banking, wallets</li><li>Made in India</li></ul>
    </div>
  </div>
  <div class="pd-specs">
    <h2 class="pd-h2">Specifications</h2>
    ${facts.length ? `<dl class="pd-facts">${facts.map(([k, v]) => `<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>` : ''}
    <table class="pd-table"><thead><tr><th>Weight</th>${hasRange ? '<th>Range</th>' : ''}<th>Price</th></tr></thead><tbody>${rows}</tbody></table>
  </div>
  <div class="pd-related">
    <h2 class="pd-h2">You may also like</h2>
    <div class="pd-rel-grid">${related.map(o => `<a class="pd-rel" href="/shop/${o.slug}/"><div class="pd-rel-img" style="background:${esc(o.bg)}"><img src="${esc(o.img)}" alt="${esc(o.name)} javelin" loading="lazy"></div><div class="pd-rel-name">${esc(o.name)}</div><div class="pd-rel-price">${from(o)}</div></a>`).join('')}</div>
  </div>
</section>
`;
}

// Search titles: short model name + what it is + weights ("Nalwa Competition Javelin 700g/800g")
const SHORT = { nalwa: 'Nalwa', chhatrapati: 'Chhatrapati', 'olympic-gold': 'Olympic Gold', 'black-panther': 'Black Panther', 'shakti-purple': 'Shakti Purple', 'shakti-red': 'Shakti Red', 'amentum-red': 'Amentum Red', 'gold-kids': 'Gold Kids', 'vayuj-400g': 'Vayuj', 'vayuj-300g': 'Vayuj' };
const KIND = { competition: 'Competition', training: 'Training', youth: 'Youth', mini: 'Mini' };
function weightsOf(p) {
  const w = [...new Set(p.variants.map(v => parseInt(v.weight)).filter(Boolean))].sort((a, b) => a - b);
  return !w.length ? '' : w.length <= 2 ? w.map(x => x + 'g').join('/') : `${w[0]}g–${w[w.length - 1]}g`;
}
function searchName(p) {
  const short = SHORT[p.slug] || p.name;
  const cat = ['competition', 'training', 'mini', 'youth'].find(c => p.cats.includes(c));
  const kind = cat && !/Kids|Mini/.test(short) ? KIND[cat] : '';
  return [short, kind, 'Javelin', weightsOf(p)].filter(Boolean).join(' ');
}

function buildProduct(p, all) {
  const url = `${SITE}/shop/${p.slug}/`;
  const prices = p.variants.map(v => v.price);
  const lo = Math.min(...prices);
  const title = `Buy ${searchName(p)} | Amentum Sports`;
  // ~155 characters so Google shows it whole: price + delivery first, then as much of the product blurb as fits
  const head = `Buy the ${searchName(p)} online${prices.length > 1 ? ' from ' : ' at '}${inr(lo)}, delivered across India.`;
  let description = head;
  const blurb = p.desc.replace(/\s*·\s*/g, ', ').replace(/\s*—\s*/g, ': ');
  for (const part of blurb.split(/(?<=\.)\s+/)) { const next = `${description} ${part.trim()}`; if (next.length > 160) break; description = next; }
  const images = [...new Set([p.img, ...p.variants.map(v => v.img), ...(GALLERY[p.slug] || [])].filter(Boolean))].map(abs);
  const product = {
    '@context': 'https://schema.org', '@type': 'Product', name: p.name, image: images, description: p.desc, url,
    ...(p.code ? { sku: p.code } : {}), brand: { '@type': 'Brand', name: 'Amentum Sports' },
    offers: p.variants.map(v => ({ '@type': 'Offer', name: v.spec, price: v.price, priceCurrency: 'INR', availability: 'https://schema.org/InStock', url, itemCondition: 'https://schema.org/NewCondition' }))
  };
  const crumbs = { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [
    { '@type': 'ListItem', position: 1, name: 'Home', item: SITE + '/' },
    { '@type': 'ListItem', position: 2, name: 'Shop', item: SITE + '/shop/' },
    { '@type': 'ListItem', position: 3, name: p.name, item: url }] };
  let html = src.replace(/<!--SEO-->[\s\S]*?<!--\/SEO-->/, seoHead('shop', { path: `/shop/${p.slug}/`, title, description, image: p.img, ld: [product, crumbs].map(ldScript).join('\n') }));
  html = html.replace(/<a id="nl-(home|shop|arena|insights)"(?: class="active")?/g, (_, k) => `<a id="nl-${k}"${k === 'shop' ? ' class="active"' : ''}`);
  // keep: nav, the shop's checkout modal, the home footer, chatbot + scripts; drop the four page sections and article pop-ups
  const [fa, fb] = between('<div id="page-home"', '<!-- /page-home -->');
  const home = src.slice(fa, fb);
  const footer = home.slice(home.lastIndexOf('<footer>'), home.lastIndexOf('</footer>') + 9);
  const shop = src.slice(...between('<div id="page-shop"', '<!-- /page-shop -->'));
  const pay = shop.slice(shop.indexOf('<div id="pay-modal"'), shop.lastIndexOf('</div>'));
  if (!footer.startsWith('<footer>') || !pay.includes('initRazorpay')) throw new Error('footer or checkout modal not found');
  const start = html.indexOf('<!-- HOME -->'), end = html.indexOf('<!-- CHATBOT -->');
  if (start < 0 || end < 0) throw new Error('<!-- HOME --> / <!-- CHATBOT --> markers not found');
  html = html.slice(0, start) + productSection(p, all) + footer + '\n</div><!-- /page-product -->\n' + pay + '\n' + html.slice(end);
  if ((html.match(/<h1[\s>]/g) || []).length !== 1) throw new Error(`${p.slug}: expected exactly one <h1>`);
  return withVersions(html);
}

const today = new Date().toISOString().slice(0, 10);
for (const [key, p] of Object.entries(PAGES)) {
  const out = path.join(ROOT, p.path === '/' ? 'index.html' : p.path.slice(1) + 'index.html');
  if (p.hidden) { fs.rmSync(path.dirname(out), { recursive: true, force: true }); continue; }
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, build(key));
}
// ---------- 404 page (served by Vercel for unknown addresses) ----------
function build404(all) {
  let html = src.replace(/<!--SEO-->[\s\S]*?<!--\/SEO-->/, `<!--SEO-->
<title>Page not found | Amentum Sports</title>
<meta name="robots" content="noindex,follow"/>
<!--/SEO-->`);
  html = html.replace(/<a id="nl-(home|shop|arena|insights)"(?: class="active")?/g, (_, k) => `<a id="nl-${k}"`);
  const home = src.slice(...between('<div id="page-home"', '<!-- /page-home -->'));
  const footer = home.slice(home.lastIndexOf('<footer>'), home.lastIndexOf('</footer>') + 9);
  const picks = all.slice(0, 6).map(o => `<a class="pd-rel" href="/shop/${o.slug}/"><div class="pd-rel-img" style="background:${esc(o.bg)}"><img src="${esc(o.img)}" alt="${esc(o.name)} javelin" loading="lazy"></div><div class="pd-rel-name">${esc(o.name)}</div></a>`).join('');
  const body = `<div id="page-product" class="page on"><section class="pd-wrap">
  <h1 class="pd-name">This page doesn't exist.</h1>
  <p class="pd-desc">The link may be old or mistyped. Browse our javelins or go back to the home page.</p>
  <div class="pd-actions" style="margin-bottom:56px"><a class="btn-buynow pd-buy" href="/shop/">Shop all javelins →</a><a class="btn-enquire pd-enq" href="/">Home</a></div>
  <div class="pd-rel-grid">${picks}</div>
</section>
${footer}
</div><!-- /page-product -->
`;
  const start = html.indexOf('<!-- HOME -->'), end = html.indexOf('<!-- CHATBOT -->');
  html = html.slice(0, start) + body + html.slice(end);
  return withVersions(html);
}

const CATALOG = catalog();
const missing = CATALOG.filter(p => !p.slug || !p.id);
if (missing.length) throw new Error('shop cards without data-href or getPrice id: ' + missing.map(p => p.name).join(', '));
for (const p of CATALOG) {
  const out = path.join(ROOT, 'shop', p.slug, 'index.html');
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, buildProduct(p, CATALOG));
}
fs.writeFileSync(path.join(ROOT, '404.html'), build404(CATALOG));
fs.writeFileSync(path.join(ROOT, 'sitemap.xml'),
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
  [...Object.values(PAGES).filter(p => !p.hidden).map(p => `  <url><loc>${SITE}${p.path}</loc><lastmod>${today}</lastmod><changefreq>${p.path === '/arena/' ? 'daily' : 'weekly'}</changefreq><priority>${p.path === '/' ? '1.0' : '0.8'}</priority></url>`),
   ...CATALOG.map(p => `  <url><loc>${SITE}/shop/${p.slug}/</loc><lastmod>${today}</lastmod><changefreq>weekly</changefreq><priority>0.7</priority></url>`)].join('\n') +
  `\n</urlset>\n`);
fs.writeFileSync(path.join(ROOT, 'robots.txt'), `User-agent: *\nAllow: /\nDisallow: /admin/\nDisallow: /api/\n\nSitemap: ${SITE}/sitemap.xml\n`);
console.log(`built ${Object.keys(PAGES).length} pages + ${CATALOG.length} product pages for ${SITE} · css ${versions['/css/style.css']} · js ${versions['/js/main.js']}`);
