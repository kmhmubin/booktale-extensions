// ScrollersPub (scrollerspub.com), after Xreader's config: a reader that mirrors other sites' novels, all through
// its JSON API (/api/novels, /api/novel/<uuid>, …/chapters, /api/chapter/<uuid>/read).
const BASE = 'https://www.scrollerspub.com';
const PAGE = 24;
const api = (path) => JSON.parse(bt.http.get(`${BASE}/api/${path}`));
const listUrl = (sort, page, q = '') => `${BASE}/api/novels?search=${q}&offset=${(page - 1) * PAGE}&limit=${PAGE}&sort_by=${sort}`;
const idOf = (url) => /\/novel\/([0-9a-f-]{36})/.exec(url)?.[1];

defineHtmlSource({
  id: 'scrollerspub',
  name: 'ScrollersPub',
  baseUrl: BASE,
  lang: 'en',
  version: '1.0.0',
  allowedDomains: ['scrollerspub.com', 'cdn.irakich.st'],
  popularUrl: (page) => listUrl('views', page),
  searchUrl: (q, page) => listUrl('views', page, q),
  filters: [
    {
      id: 'sort',
      label: 'Sort By',
      kind: 'chips',
      options: [
        { id: 'views', label: 'Most Viewed' },
        { id: 'last_update_at', label: 'Updated' },
        { id: 'created_at', label: 'New' },
        { id: 'rating', label: 'Rating' },
        { id: 'chapter_count', label: 'Most Chapters' },
      ],
    },
  ],
  browseUrl: (page, picked) => listUrl(picked.sort?.[0] || 'views', page),
  list: (body) => {
    const d = JSON.parse(body);
    return {
      novels: d.items.map((n) => ({ title: n.title, url: `${BASE}/novel/${n.id}`, cover: n.cover_url || null })),
      hasNext: d.offset + d.items.length < d.total,
    };
  },
  novelPage: (url) => {
    const id = idOf(url);
    const n = api(`novel/${id}`);
    // One request covers the whole list (the API takes any limit).
    const total = api(`novel/${id}/chapters?limit=1&offset=0`).total;
    const chapters = api(`novel/${id}/chapters?limit=${Math.max(total, 1)}&offset=0`).items.map((c) => ({
      title: c.title,
      url: `${BASE}/read/${c.id}`,
    }));
    return {
      title: n.title,
      author: [].concat(n.authors || []).join(', ') || null,
      cover: n.cover_url || null,
      summary: n.synopsis || null,
      status: { ongoing: 'Ongoing', completed: 'Completed', hiatus: 'Hiatus' }[n.status] || null,
      genres: (n.tags || []).slice(0, 12),
      rating: n.rating || null,
      ratingScale: 5,
      chapters,
    };
  },
  chapterText: (url) => api(`chapter/${/\/read\/([0-9a-f-]{36})/.exec(url)[1]}/read`).content,
});
