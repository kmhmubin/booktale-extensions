// Scribble Hub (scribblehub.com), after Xreader's config. Its Cloudflare refuses any client that isn't a real browser,
// even with the browser's clearance (Dec 2026), so every page comes through the app's browser (`bt.http.render`).
const BASE = 'https://www.scribblehub.com';
// A render returns only the awaited elements (once they hold real text), so each wait names everything read.
const page = (url, wait) => bt.http.render(url, wait);
const NOVEL = 'div.fic_title, span.auth_name_fic, div.fic_image img, div.wi_fic_desc, div.copyright, span.wi_fic_genre, #pagination-mesh-toc';
const rank = (sort, page) => `${BASE}/series-ranking/?sort=${sort}&order=1${page > 1 ? '&pg=' + page : ''}`;

defineHtmlSource({
  id: 'scribblehub',
  name: 'Scribble Hub',
  baseUrl: BASE,
  lang: 'en',
  version: '1.1.2',
  allowedDomains: ['scribblehub.com', 'cdn.scribblehub.com'],
  popularUrl: (page) => rank(1, page),
  searchUrl: (q, page) => `${BASE}/series-finder/?sf=1&sh=${q}${page > 1 ? '&pg=' + page : ''}`,
  filters: [
    {
      id: 'sort',
      label: 'Ranking',
      kind: 'chips',
      options: [
        { id: '1', label: 'Views' },
        { id: '2', label: 'Readers' },
        { id: '3', label: 'Favorites' },
        { id: '4', label: 'Chapters' },
        { id: '5', label: 'Rating' },
        { id: '6', label: 'Trending' },
      ],
    },
  ],
  browseUrl: (page, picked) => rank(picked.sort?.[0] || '1', page),
  // ponytail: an empty search never shows the awaited rows, so it ends as a failed render, not an empty list.
  fetchList: (url) => page(url, 'div.search_main_box, a.page-link.next'),
  list: {
    item: 'div.search_main_box',
    link: 'div.search_title a',
    cover: 'div.search_img img',
    next: 'a.page-link.next',
  },
  novelPage: (url) => {
    const html = page(url, NOVEL);
    const t = (css) => bt.html.selectFirst(html, css)?.text.trim() || null;
    const img = bt.html.selectFirst(html, 'div.fic_image img');
    return {
      title: t('div.fic_title'),
      author: t('span.auth_name_fic'),
      cover: img ? img.attrs['data-src'] || img.attrs.src : null,
      summary: t('div.wi_fic_desc'),
      status: /\b(Ongoing|Completed|Hiatus|Dropped)\b/.exec(t('div.copyright ul') || '')?.[1] || null,
      genres: bt.html.select(html, 'span.wi_fic_genre a.fic_genre').map((a) => a.text.trim()),
    };
  },
  // The table of contents runs newest first, 15 a page (`?toc=N`): read it from the last page back, so the app's
  // page 1 is the first 15 chapters. The last page's number is in the novel page's pagination.
  // ponytail: one browser render per 15 chapters, loaded while the reader browses; fine until a faster list shows up.
  chapterPage: (url, n) => {
    const last = Math.max(1, ...bt.html.select(page(url, NOVEL), '#pagination-mesh-toc a').map((a) => +a.text || 0));
    const toc = last - n + 1;
    const base = url.split(/[?#]/)[0];
    const html = page(`${base}?toc=${toc}`, 'li.toc_w');
    const chapters = bt.html
      .select(html, 'li.toc_w a.toc_a')
      .map((a) => ({ title: a.attrs.title || a.text.trim(), url: bt.url.resolve(BASE, a.attrs.href) }))
      .reverse();
    return { chapters, hasNext: toc > 1 };
  },
  chapterText: (url) => bt.html.selectFirst(page(url, 'div#chp_raw'), 'div#chp_raw')?.html || null,
});
