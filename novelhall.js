// NovelHall (novelhall.com), after LNReader's plugin; the site was redesigned since (novel cards, chapter lists in
// pages of 500 at /<novel>/chapters/N/).
const BASE = 'https://www.novelhall.com';
const GENRES = [
  ['action3', 'Action'], ['adult', 'Adult'], ['adventure', 'Adventure'], ['billionaire20223', 'Billionaire'],
  ['ceo2022', 'CEO'], ['comedy3', 'Comedy'], ['drama20233', 'Drama'], ['eastern', 'Eastern'],
  ['fantasy20223', 'Fantasy'], ['fantasy_romance', 'Fantasy Romance'], ['game20233', 'Game'], ['harem20223', 'Harem'],
  ['historical2023', 'Historical'], ['historical_romance2023', 'Historical Romance'], ['josei', 'Josei'],
  ['modern_life', 'Modern Life'], ['modern_romance', 'Modern Romance'], ['romance20223', 'Romance'],
  ['romantic3', 'Romantic'], ['scifi', 'Sci-fi'], ['urban', 'Urban'], ['urban_life', 'Urban Life'],
  ['xianxia2022', 'Xianxia'], ['yaoi3', 'Yaoi'], ['other', 'Other'],
];
const pageP = (page) => (page > 1 ? `${page}/` : '');
// "Author：Name" spans under the title.
const tag = (html, label) =>
  bt.html.select(html, 'div.booktag span').map((s) => s.text.trim()).find((t) => t.startsWith(label))?.replace(/^[^：:]*[：:]\s*/, '');

defineHtmlSource({
  id: 'novelhall',
  name: 'NovelHall',
  baseUrl: BASE,
  lang: 'en',
  version: '1.0.0',
  allowedDomains: ['novelhall.com'],
  popularUrl: (page) => `${BASE}/rank/power/${pageP(page)}`,
  searchUrl: (q, page) => `${BASE}/search?q=${q}${page > 1 ? '&page=' + page : ''}`,
  filters: [
    {
      id: 'sort',
      label: 'Lists',
      kind: 'chips',
      disabledBy: ['genre'],
      options: [
        { id: 'rank/power', label: 'Power Ranking' },
        { id: 'rank/trending', label: 'Trending' },
        { id: 'rank/latest', label: 'Latest' },
        { id: 'rank/new', label: 'New' },
        { id: 'completed', label: 'Completed' },
        { id: 'all', label: 'All' },
      ],
    },
    { id: 'genre', label: 'Genres', kind: 'chips', optional: true, options: GENRES.map(([id, label]) => ({ id, label })) },
  ],
  browseUrl: (page, picked) => {
    const genre = picked.genre?.[0];
    return genre ? `${BASE}/genre/${genre}/${pageP(page)}` : `${BASE}/${picked.sort?.[0] || 'rank/power'}/${pageP(page)}`;
  },
  list: {
    item: 'article.novel-card',
    link: 'h2.novel-card-title a',
    cover: 'a.novel-card-cover img',
    author: 'span.novel-card-author',
    next: 'link[rel=next]',
  },
  novelPage: {
    title: 'div.book-info h1',
    author: (html) => tag(html, 'Author'),
    cover: 'div.intro img',
    summary: (html) => bt.html.selectFirst(html, 'div.intro span.js-close-wrap')?.text.trim() || bt.html.selectFirst(html, 'div.intro')?.text.trim(),
    status: (html) => tag(html, 'Status')?.replace('Active', 'Ongoing'),
    genres: 'div.booktag a[href^="/genre/"]',
  },
  // 500 chapters a page; the first page puts a few late chapters first (site bug), so sort by chapter id.
  chapters: (url, html) => {
    const pages = bt.html.select(html, '#catalog-ranges a').map((a) => a.attrs.href).slice(1);
    const all = [html, ...pages.map((h) => bt.http.get(bt.url.resolve(BASE, h)))].flatMap((p) =>
      bt.html.select(p, '#chapter-list-ul li.chapter-li a').map((a) => ({ title: a.text.trim(), url: bt.url.resolve(BASE, a.attrs.href) })),
    );
    const id = (c) => +(/\/(\d+)\.html/.exec(c.url)?.[1] || 0);
    return all.filter((c) => id(c)).sort((a, b) => id(a) - id(b));
  },
  content: '#htmlContent',
});
