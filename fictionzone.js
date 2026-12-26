// Fiction Zone (fictionzone.net), after LNReader's plugin. Everything comes from the site's JSON API, reached
// through its own proxy: POST /api/__api_party/fictionzone with the API path in the body. Guests get the start of
// each chapter only ("Please, Login to continue reading."), shown with a note to sign in; signed in, the site's
// token (cookie fz_access_token) goes along as a bearer header and the whole text comes back. Chapter addresses are the site's (/novel/<slug>/<chapter id>), with the novel id in the #fragment,
// which never reaches the site.
const BASE = 'https://fictionzone.net';
const GENRES = [
  [3, 'Fan-Fiction'], [1, 'Fantasy'], [61, 'Games & Virtual Reality'], [59, 'Historical'],
  [60, 'Military & Espionage'], [8, 'Romance'], [6, 'Sci-Fi'], [62, 'Sports'], [63, 'Suspense & Horror'], [2, 'Urban'],
];
const PREVIEW = 'Please, Login to continue reading.';

const api = (path) => {
  // Signed in, the site keeps its API token in a cookie and sends it as a bearer header through the proxy.
  const token = bt.http.cookie(BASE, 'fz_access_token');
  const auth = token ? [['authorization', `Bearer ${decodeURIComponent(token)}`]] : [];
  const r = JSON.parse(
    bt.http.send(`${BASE}/api/__api_party/fictionzone`, {
      headers: { 'Content-Type': 'application/json', Accept: 'application/json', ...(token ? { Authorization: auth[0][1] } : {}) },
      body: { path, headers: [['content-type', 'application/json'], ...auth], method: 'GET' },
    }),
  );
  if (!r.success || !r.data) throw new Error(r.message || `Fiction Zone: no data for ${path}`);
  return r;
};
// Covers come base64-encoded.
const cover = (s) => {
  if (!s || s.startsWith('http')) return s || null;
  const t = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  let bits = 0, acc = 0, out = '';
  for (const ch of s.replace(/[^A-Za-z0-9+/]/g, '')) {
    acc = (acc << 6) | t.indexOf(ch);
    bits += 6;
    if (bits >= 8) {
      bits -= 8;
      out += String.fromCharCode((acc >> bits) & 255);
    }
  }
  return out.startsWith('http') ? out : null;
};
const slugOf = (url) => /\/novel\/([^/?#]+)/.exec(url)?.[1];
const paragraphs = (t) =>
  t.split(/\r?\n+/).map((p) => p.trim()).filter(Boolean).map((p) => `<p>${p.replace(/&/g, '&amp;').replace(/</g, '&lt;')}</p>`).join('');

defineHtmlSource({
  id: 'fictionzone',
  name: 'Fiction Zone',
  baseUrl: BASE,
  lang: 'en',
  version: '1.0.1',
  api: 2,
  allowedDomains: ['fictionzone.net'],
  // Login is a dialog on the home page.
  signInUrl: BASE,
  // The list "URL" is the API path; fetchList sends it through the proxy.
  popularUrl: (page) => `/platform/browse?page=${page}&page_size=20&sort_by=bookmark_count&sort_order=desc`,
  searchUrl: (q, page) => `/platform/browse?search=${q}&search_in_synopsis=true&page=${page}&page_size=20&sort_by=bookmark_count&sort_order=desc`,
  filters: [
    {
      id: 'sort',
      label: 'Sort',
      kind: 'chips',
      options: [
        { id: 'bookmark_count', label: 'Most Bookmarked' },
        { id: 'views_all', label: 'Most Read' },
        { id: 'rating', label: 'Top Rated' },
        { id: 'created_at', label: 'New' },
        { id: 'chapter_count', label: 'Most Chapters' },
      ],
    },
    { id: 'genre', label: 'Genres', kind: 'multi', optional: true, options: GENRES.map(([id, label]) => ({ id: String(id), label })) },
  ],
  browseUrl: (page, picked) =>
    `/platform/browse?page=${page}&page_size=20&sort_by=${picked.sort?.[0] || 'bookmark_count'}&sort_order=desc` +
    (picked.genre?.length ? `&genre_ids=${picked.genre.join(',')}` : ''),
  fetchList: (path) => api(path),
  list: (r) => ({
    novels: (r.data.novels || []).map((n) => ({
      title: n.title,
      url: `${BASE}/novel/${n.slug}`,
      cover: cover(n.image),
      chapters: n.chapter_count ?? null,
    })),
    hasNext: !!r.data.pagination?.has_next,
  }),
  novelPage: (url) => {
    const slug = slugOf(url);
    const n = api(`/platform/novel-details?slug=${slug}`).data;
    // The whole list comes at once (4,851 chapters is 1 MB), oldest first.
    const list = api(`/platform/chapter-lists?novel_id=${n.id}`).data.chapters || [];
    return {
      title: n.title,
      author: (n.contributors || []).filter((c) => c.role === 'author').map((c) => c.display_name).join(', ') || null,
      cover: cover(n.image),
      summary: n.synopsis || null,
      status: n.status === 1 ? 'Ongoing' : n.status === 2 ? 'Completed' : null,
      genres: [...(n.genres || []).filter((g) => g.kind === 'genre'), ...(n.tags || [])].map((g) => g.name),
      chapterCount: n.total_chapters ?? null,
      rating: n.rating || null,
      ratingCount: n.rating_count ?? null,
      chapters: list.map((c) => ({ title: c.title, url: `${BASE}/novel/${slug}/${c.chapter_id}#novel=${n.id}` })),
    };
  },
  chapterText: (url) => {
    const id = /\/novel\/[^/]+\/(\d+)/.exec(url)?.[1];
    const novel = /#novel=(\d+)/.exec(url)?.[1] || api(`/platform/novel-details?slug=${slugOf(url)}`).data.id;
    const r = api(`/platform/chapter-content?novel_id=${novel}&chapter_id=${id}`);
    const text = r.data.content ? paragraphs(r.data.content) : null;
    // ponytail: a guest gets the opening only; show it with a note (a download keeps the cut text until re-downloaded).
    return r.message === PREVIEW && text ? `${text}<p><i>Sign in on Fiction Zone's browse page to read the rest of this chapter.</i></p>` : text;
  },
});
