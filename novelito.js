// Novelito (noveli.to), after LNReader's plugin: a JSON API behind the site (/api/novels, /api/novels/<id>,
// …/chapters). Since Dec 2026 the site refuses every client that isn't a real browser (403, by TLS fingerprint, no
// challenge to pass), so everything goes through the app's browser: the API's JSON as a rendered page, and chapter
// text from the site's reader page (its API wants a Referer a page load can't send).
const BASE = 'https://noveli.to';
const API = `${BASE}/api`;
const PAGE = 36;
const unhtml = (s) => s.replace(/<[^>]+>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');
const json = (url) => JSON.parse(unhtml(bt.http.render(url, 'body')));
const get = (path) => json(`${API}${path}`);
const cover = (v) => (!v ? null : /^https?:/.test(v) ? v : v.startsWith('//') ? 'https:' + v : BASE + (v[0] === '/' ? v : '/' + v));
const listUrl = (sort, page, picked = {}) =>
  `${API}/novels?page=${page}&limit=${PAGE}&sort=${sort}` +
  (picked.status?.[0] ? `&status=${picked.status[0]}` : '') +
  (picked.genres?.length ? `&genres=${encodeURIComponent(picked.genres.join(','))}` : '');
// Reader chrome and site notices the API mixes into the paragraphs.
const CHROME = new Set(['Settings', 'Font Size', 'A', '16px', 'Font Family', 'Background Color', 'Provided by Noveli.to',
  'If you want to support more free releases please read on Noveli.to']);
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

defineHtmlSource({
  id: 'novelito',
  name: 'Novelito',
  baseUrl: BASE,
  lang: 'en',
  version: '1.0.1',
  api: 2,
  allowedDomains: ['noveli.to'],
  popularUrl: (page) => listUrl('popular', page),
  searchUrl: (q, page) => `${API}/novels/search?q=${q}&limit=${PAGE}&page=${page}`,
  filters: [
    {
      id: 'sort',
      label: 'Sort By',
      kind: 'chips',
      options: [
        { id: 'popular', label: 'Popular' },
        { id: 'trending', label: 'Trending' },
        { id: 'rating', label: 'Top Rated' },
        { id: 'views', label: 'Most Viewed' },
        { id: 'newest', label: 'Newest' },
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
    {
      id: 'genres',
      label: 'Genres',
      kind: 'multi',
      optional: true,
      options: ['LitRPG', 'Progression', 'Fantasy', 'Action', 'Adventure', 'Cultivation', 'Martial Arts', 'Sci-Fi',
        'Time Loop', 'Comedy', 'Romance'].map((g) => ({ id: g, label: g })),
    },
  ],
  browseUrl: (page, picked) => listUrl(picked.sort?.[0] || 'popular', page, picked),
  fetchList: (url) => JSON.stringify(json(url)),
  list: (body) => {
    const d = JSON.parse(body).data || [];
    // The reader page wants the slug, the API the id: keep both.
    return { novels: d.map((n) => ({ title: n.title, url: `${BASE}/novel/${n.slug}#${n.id}`, cover: cover(n.cover_image) })), hasNext: d.length >= PAGE };
  },
  novelPage: (url) => {
    const [, slug, id] = /\/novel\/([^/#?]+)#(\d+)/.exec(url);
    const n = get(`/novels/${id}`).data;
    const seen = new Set();
    const chapters = (get(`/novels/${id}/chapters`).chapters || [])
      .filter((c) => !seen.has(c.id) && seen.add(c.id))
      .map((c, i) => ({ n: typeof c.chapter_number === 'number' ? c.chapter_number : i, title: (c.title || '').trim() || `Chapter ${c.chapter_number ?? i + 1}`, url: `${BASE}/novel/${slug}/${c.slug}` }))
      .sort((a, b) => a.n - b.n)
      .map(({ title, url: u }) => ({ title, url: u }));
    const status = String(n.status || '').toLowerCase();
    return {
      title: n.title,
      author: n.author || null,
      cover: cover(n.cover_image),
      summary: n.description ? n.description.replace(/<br\s*\/?>/gi, '\n').replace(/<\/p>/gi, '\n\n').replace(/<[^>]+>/g, '').trim() : null,
      status: status === 'completed' ? 'Completed' : /ongoing|releasing/.test(status) ? 'Ongoing' : /hiatus|paused/.test(status) ? 'Hiatus' : null,
      genres: (n.genres || []).filter((g) => typeof g === 'string'),
      chapters,
    };
  },
  // The reader page: one `div#p-<n> > p` per paragraph, beside watermark (`#p-wm-…`) and trap (`#p-trap-…`) divs.
  chapterText: (url) =>
    bt.html
      .select(bt.http.render(url, 'main div[id^="p-"]'), 'div[id^="p-"]')
      .filter((d) => /^p-\d+$/.test(d.attrs.id || ''))
      .map((d) => bt.html.selectFirst(d.html, 'p')?.text.trim())
      .filter((t) => t && !CHROME.has(t))
      .map((t) => `<p>${esc(t)}</p>`)
      .join('\n'),
});
