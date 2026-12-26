// Novel Phoenix (novelphoenix.com), a NovelFire-theme site (Xreader lists it in its NovelFire family). It answers
// 429 after ~17 quick requests (Retry-After 4 s); one request a second never trips it (26 Dec 2026), hence `rate`.
const BASE = 'https://novelphoenix.com';
const GENRES = [
  'action', 'adult', 'adventure', 'anime', 'arts', 'comedy', 'drama', 'eastern', 'ecchi', 'fan-fiction', 'fantasy',
  'game', 'gender-bender', 'harem', 'historical', 'horror', 'isekai', 'josei', 'lgbt', 'magic', 'magical-realism',
  'manhua', 'martial-arts', 'mature', 'mecha', 'military', 'modern-life', 'movies', 'mystery', 'other',
  'psychological', 'realistic-fiction', 'reincarnation', 'romance', 'school-life', 'sci-fi', 'seinen', 'shoujo',
  'shoujo-ai', 'shounen', 'shounen-ai', 'slice-of-life', 'smut', 'sports', 'supernatural', 'system', 'tragedy',
  'urban', 'urban-life', 'video-games', 'war', 'wuxia', 'xianxia', 'xuanhuan', 'yaoi', 'yuri',
];
const label = (id) => (id === 'lgbt' ? 'LGBT+' : id.split('-').map((w) => w[0].toUpperCase() + w.slice(1)).join(' '));
const card = {
  item: 'ul.novel-list li.novel-item',
  link: 'a',
  title: 'h4.novel-title',
  cover: 'img',
  chapters: 'div.novel-stats',
};

defineHtmlSource({
  id: 'novelphoenix',
  name: 'Novel Phoenix',
  baseUrl: BASE,
  lang: 'en',
  version: '1.1.0',
  rate: 1000,
  allowedDomains: ['novelphoenix.com'],
  popularUrl: (page) => `${BASE}/genre-all/sort-popular/status-all/all-novel?page=${page}`,
  authorUrl: (name, page) => `${BASE}/author/${encodeURIComponent(name.toLowerCase().replace(/\s+/g, '-'))}${page > 1 ? '?page=' + page : ''}`,
  searchUrl: (q, page) => `${BASE}/search?keyword=${q}&type=both&page=${page}`,
  filters: [
    {
      id: 'sort',
      label: 'Sort',
      kind: 'chips',
      options: [
        { id: 'popular', label: 'Popular' },
        { id: 'trending', label: 'Trending' },
        { id: 'latest', label: 'Latest Update' },
        { id: 'new', label: 'New' },
      ],
    },
    {
      id: 'status',
      label: 'Status',
      kind: 'chips',
      optional: true,
      options: [
        { id: 'ongoing', label: 'Ongoing' },
        { id: 'completed', label: 'Completed' },
      ],
    },
    { id: 'genre', label: 'Genres', kind: 'chips', optional: true, options: GENRES.map((g) => ({ id: g, label: label(g) })) },
  ],
  browseUrl: (page, picked) =>
    `${BASE}/genre-${picked.genre?.[0] || 'all'}/sort-${picked.sort?.[0] || 'popular'}/status-${picked.status?.[0] || 'all'}/all-novel?page=${page}`,
  list: (html) => {
    const novels = bt.html
      .select(html, card.item)
      .map((row) => {
        const a = bt.html.selectFirst(row.outer, 'a');
        const img = bt.html.selectFirst(row.outer, 'img');
        const src = img && (img.attrs['data-src'] || img.attrs.src);
        const count = /([\d,]+)\s*Chapters/.exec(bt.html.selectFirst(row.outer, card.chapters)?.text || '');
        return a && {
          title: (bt.html.selectFirst(row.outer, card.title)?.text || a.attrs.title || '').trim(),
          url: bt.url.resolve(BASE, a.attrs.href),
          cover: src && !src.startsWith('data:') ? bt.url.resolve(BASE, src) : null,
          chapters: count ? parseInt(count[1].replace(/,/g, ''), 10) : null,
        };
      })
      .filter((n) => n && n.title);
    // The pager links the next page by number; past the last page the list is empty.
    return { novels, hasNext: novels.length >= 20 };
  },
  novelPage: {
    title: 'h1.novel-title',
    author: '[itemprop=author]',
    cover: 'figure.cover img',
    summary: (html) =>
      bt.html.select(html, 'div.summary div.content p').map((p) => p.text.trim()).filter(Boolean).join('\n\n'),
    status: 'div.header-stats strong.ongoing, div.header-stats strong.completed',
    chapterCount: 'div.header-stats span:first-child strong',
    genres: 'div.categories a.property-item',
    rating: 'div.rating strong.nub',
  },
  // 100 chapters a page, oldest first.
  chapterPage: (url, page) => {
    const html = bt.http.get(`${url}/chapters?page=${page}`);
    const chapters = bt.html.select(html, 'ul.chapter-list li a').map((a) => {
      const no = bt.html.selectFirst(a.outer, '.chapter-no')?.text.trim();
      const title = bt.html.selectFirst(a.outer, '.chapter-title')?.text.trim();
      return { title: [no, title].filter(Boolean).join(' · ') || a.text.trim(), url: bt.url.resolve(BASE, a.attrs.href) };
    });
    return { chapters, hasNext: chapters.length >= 100 };
  },
  // The text block also carries share buttons and ad slots in divs: keep its paragraphs only.
  content: (html) => bt.html.select(html, '#content > p').map((p) => p.outer).join('') || null,
});
