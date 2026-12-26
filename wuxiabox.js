// WuxiaBox (wuxiabox.com), an EmpireCMS site (Xreader's EmpireCMS family, checked against archived pages). The whole
// site sits behind a Cloudflare check: the app's browser passes it once and its clearance is replayed.
const BASE = 'https://www.wuxiabox.com';
const GENRES = [
  'action', 'adventure', 'comedy', 'contemporary-romance', 'drama', 'eastern-fantasy', 'fan-fiction', 'fantasy',
  'fantasy-romance', 'game', 'gender-bender', 'harem', 'historical', 'horror', 'isekai', 'josei', 'magic',
  'magical-realism', 'martial-arts', 'mecha', 'military', 'mystery', 'psychological', 'romance', 'school-life',
  'sci-fi', 'seinen', 'shoujo', 'shoujo-ai', 'shounen', 'shounen-ai', 'slice-of-life', 'sports', 'supernatural',
  'tragedy', 'urban', 'urban-life', 'video-games', 'virtual-reality', 'wuxia', 'xianxia', 'xuanhuan', 'yaoi', 'yuri',
];
const label = (g) => g.split('-').map((w) => w[0].toUpperCase() + w.slice(1)).join(' ');
// Lists: /list/<genre|all>/<status|all>-<sort>-<page from 0>.html
const listUrl = (genre, status, sort, page) => `${BASE}/list/${genre}/${status}-${sort}-${page - 1}.html`;

defineHtmlSource({
  id: 'wuxiabox',
  name: 'WuxiaBox',
  baseUrl: BASE,
  lang: 'en',
  version: '1.0.0',
  allowedDomains: ['wuxiabox.com'],
  popularUrl: (page) => listUrl('all', 'all', 'onclick', page),
  // The EmpireCMS search form answers with a redirect to its results page (one page).
  searchForm: (q) => ({ url: `${BASE}/e/search/index.php`, form: { show: 'title', tempid: '1', tbname: 'news', keyboard: q } }),
  filters: [
    {
      id: 'sort',
      label: 'Sort By',
      kind: 'chips',
      options: [
        { id: 'onclick', label: 'Popular' },
        { id: 'lastdotime', label: 'Updated' },
        { id: 'newstime', label: 'New' },
      ],
    },
    {
      id: 'status',
      label: 'Status',
      kind: 'chips',
      optional: true,
      options: [
        { id: 'Ongoing', label: 'Ongoing' },
        { id: 'Completed', label: 'Completed' },
      ],
    },
    { id: 'genre', label: 'Genres', kind: 'chips', optional: true, options: GENRES.map((g) => ({ id: g, label: label(g) })) },
  ],
  browseUrl: (page, picked) =>
    listUrl(picked.genre?.[0] || 'all', picked.status?.[0] || 'all', picked.sort?.[0] || 'onclick', page),
  list: {
    item: 'li.novel-item',
    link: 'a[title]',
    title: 'h4.novel-title',
    cover: 'img',
  },
  novelPage: {
    title: 'h1.novel-title',
    author: 'div.author [itemprop=author]',
    cover: 'figure.cover img',
    summary: 'div.summary div.content',
    status: 'div.header-stats span:nth-child(2) strong',
    genres: 'div.categories a.property-item',
  },
  // 100 chapters a page; page N of the list is fy.php page N-1.
  chapterPage: (url, page) => {
    const slug = /\/novel\/([^/]+?)\.html/.exec(url)[1];
    const html = bt.http.get(`${BASE}/e/extend/fy.php?page=${page - 1}&wjm=${slug}`);
    const chapters = bt.html.select(html, 'ul.chapter-list li a').map((a) => ({
      title: bt.html.selectFirst(a.outer, '.chapter-title')?.text.trim() || a.attrs.title || a.text.trim(),
      url: bt.url.resolve(BASE, a.attrs.href),
    }));
    return { chapters, hasNext: chapters.length >= 100 };
  },
  content: 'div.chapter-content',
});
