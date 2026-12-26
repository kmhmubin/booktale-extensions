// Empire Novel (empirenovel.com), after Xreader's config. Every page sits behind a Cloudflare check: the app's browser
// passes it once and its clearance is replayed. The novel page lists chapters newest first, 30 a page (?page=N).
const BASE = 'https://www.empirenovel.com';
// The chapter text container was never pinned down off-device: the first of these that has text wins.
const TEXT = ['div.chapter-content', 'div.reading-content', '#chapter-content', 'div.text-content', 'div.show_chapter', 'div.entry-content', '#textToRead'];

defineHtmlSource({
  id: 'empirenovel',
  name: 'Empire Novel',
  baseUrl: BASE,
  lang: 'en',
  version: '1.0.0',
  allowedDomains: ['empirenovel.com'],
  popularUrl: (page) => `${BASE}/novels-list?page=${page}`,
  searchUrl: (q, page) => `${BASE}/novels-list?search=${q}&page=${page}`,
  list: {
    item: 'div.row div.col',
    link: 'a[href*="/novel/"]',
    title: 'h2.fs-6.fw-bold',
    cover: 'img.lazyload',
    next: 'ul.pagination a.page-link[rel=next]',
  },
  novelPage: {
    title: 'h1',
    cover: 'img.lazyload',
    summary: (html) => (bt.html.selectFirst(html, 'div.novellist_item_description') || bt.html.selectFirst(html, '#more'))?.text.trim(),
  },
  chapters: (url, html) => {
    const base = url.replace(/[?#].*$/, '');
    const rows = (h) =>
      bt.html
        .select(h, 'a[href*="/novel/"]')
        .filter((a) => /\/novel\/[-a-z0-9]+\/\d+\/?$/.test(a.attrs.href || ''))
        .map((a) => ({ title: a.text.trim().replace(/\s+/g, ' '), url: bt.url.resolve(BASE, a.attrs.href) }));
    const out = rows(html);
    for (let page = 2; page < 500; page++) {
      const more = rows(bt.http.get(`${base}?page=${page}`)).filter((c) => !out.some((o) => o.url === c.url));
      if (!more.length) break;
      out.push(...more);
    }
    const n = (c) => +/\/(\d+)\/?$/.exec(c.url)[1];
    return out.sort((a, b) => n(a) - n(b));
  },
  content: (html) => {
    for (const css of TEXT) {
      const el = bt.html.selectFirst(html, css);
      if (el && el.text.trim().length > 200) return el.html.replace(/<(script|style|ins|iframe)[\s\S]*?<\/\1>/g, '');
    }
    return null;
  },
});
