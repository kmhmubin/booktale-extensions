// MVLEMPYR (mvlempyr.io), after LNReader's plugin. The catalogue and chapter lists come from the site's WordPress
// API at chap.heliosarchive.online; novel and chapter pages are plain HTML on www.mvlempyr.io.
const BASE = 'https://www.mvlempyr.io';
const WP = 'https://chap.heliosarchive.online/wp-json/wp/v2';
const PAGE = 20;
const cover = (code) => `https://assets.mvlempyr.app/images/600/${code}.webp`;
const card = (n) => ({ title: n.name, url: `${BASE}/novel/${n.slug}`, cover: cover(n['novel-code']) });
// A novel's chapters are WordPress posts tagged 7^code mod 1999999997 (the site's own scheme).
const tagOf = (code) => {
  const m = 1999999997n;
  let r = 1n, b = 7n, e = BigInt(code);
  for (; e > 0n; e >>= 1n) {
    if (e & 1n) r = (r * b) % m;
    b = (b * b) % m;
  }
  return r.toString();
};

defineHtmlSource({
  id: 'mvlempyr',
  name: 'MVLEMPYR',
  baseUrl: BASE,
  lang: 'en',
  version: '1.0.0',
  api: 2,
  allowedDomains: ['mvlempyr.io', 'chap.heliosarchive.online', 'assets.mvlempyr.app'],
  popularUrl: (page) => `${WP}/mvl-novels?per_page=${PAGE}&page=${page}&orderby=modified`,
  // ponytail: the API can't search and the full list is 26 MB, so search covers the 3,000 most recently updated
  // novels (one ~6 MB list, kept 15 minutes); a site search endpoint, if one appears, replaces this.
  searchUrl: (q, page) => `${WP}/mvl-novels?per_page=3000&page=1&orderby=modified#${page}:${q}`,
  fetchList: (url) => {
    const [, page, q] = /#(\d+):(.*)$/.exec(url) || [];
    if (!q) return bt.http.get(url);
    const r = bt.http.jsonPage(url.replace(/#.*$/, ''), { start: (page - 1) * PAGE, count: PAGE, search: ['name', decodeURIComponent(q)] });
    return JSON.stringify({ items: r.items, more: page * PAGE < r.total });
  },
  filters: [
    {
      id: 'sort',
      label: 'Sort By',
      kind: 'chips',
      options: [
        { id: 'modified', label: 'Updated' },
        { id: 'date', label: 'New' },
      ],
    },
  ],
  browseUrl: (page, picked) => `${WP}/mvl-novels?per_page=${PAGE}&page=${page}&orderby=${picked.sort?.[0] || 'modified'}`,
  list: (body) => {
    const d = JSON.parse(body);
    const items = Array.isArray(d) ? d : d.items;
    return { novels: items.map(card), hasNext: Array.isArray(d) ? items.length === PAGE : d.more };
  },
  novelPage: {
    title: 'h1.novel-title',
    author: (html) => /Author:<\/div><div>([^<]+)</.exec(html)?.[1]?.trim(),
    cover: 'img.novel-image',
    summary: 'div.synopsis.w-richtext',
    status: '.novelstatustextlarge',
    genres: 'a.g-t-link.novelpage[href^="/genre/"]',
  },
  // 500 posts a page, newest first.
  chapters: (url, html) => {
    const code = bt.html.selectFirst(html, '#novel-code')?.text.trim();
    if (!code) return [];
    const tag = tagOf(code);
    const out = [];
    for (let page = 1; ; page++) {
      const posts = JSON.parse(bt.http.get(`${WP}/posts?tags=${tag}&per_page=500&page=${page}&_fields=acf`));
      if (!Array.isArray(posts)) break;
      out.push(...posts.map((p) => ({ n: +p.acf.chapter_number, title: p.acf.ch_name, url: `${BASE}/chapter/${p.acf.novel_code}-${p.acf.chapter_number}` })));
      if (posts.length < 500) break;
    }
    return out.sort((a, b) => a.n - b.n).map(({ title, url }) => ({ title, url }));
  },
  content: '#chapter > span',
});
