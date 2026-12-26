// WTR-LAB (wtr-lab.com), machine-translated Chinese web novels, after LNReader's plugin. Lists come from the
// pages' __NEXT_DATA__, search and chapters from the site's JSON API. Chapter text is the site's AI translation
// (POST /api/reader/get, then its content_url): plain paragraphs with glossary tokens (※12⛬) for names. Its
// "web" mode is encrypted Chinese for the browser to translate, so it is not used. Guests read the first 10
// chapters; past that the site says "You are not logged in!" and the app offers Sign In. Paid (locked) chapters
// are left out.
const BASE = 'https://wtr-lab.com';
const SORTS = [
  ['view', 'Most Read'], ['weekly_rank', 'Weekly Rank'], ['monthly_rank', 'Monthly Rank'], ['rating', 'Top Rated'],
  ['update', 'Latest Update'], ['date', 'New'], ['chapter', 'Most Chapters'], ['reader', 'Most Readers'],
];

// base64url → UTF-8 text.
const unb64 = (s) => {
  const t = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  const bytes = [];
  let bits = 0, acc = 0;
  for (const ch of s.replace(/-/g, '+').replace(/_/g, '/').replace(/=+$/, '')) {
    const v = t.indexOf(ch);
    if (v < 0) return '';
    acc = (acc << 6) | v;
    bits += 6;
    if (bits >= 8) {
      bits -= 8;
      bytes.push((acc >> bits) & 255);
    }
  }
  let out = '';
  for (let i = 0; i < bytes.length; ) {
    const b = bytes[i++];
    const n = b < 0x80 ? 0 : b < 0xe0 ? 1 : b < 0xf0 ? 2 : 3;
    let c = n ? b & (0x3f >> n) : b;
    for (let k = 0; k < n; k++) c = (c << 6) | (bytes[i++] & 63);
    out += String.fromCodePoint(c);
  }
  return out;
};
// Titles hide words as %{"shown":"base64"} or %{shown|base64}: put the real words back.
const tokens = (s) =>
  (s || '').replace(/%\{(?:"([^"]*)":\s*"?([A-Za-z0-9+/=_-]+)"?|([^|{}%]+?)\s*\|\s*([A-Za-z0-9+/=_-]+))\}/g, (m, a, b, c, d) =>
    unb64(b ?? d) || (a ?? c ?? '').trim() || m,
  );
const nextData = (html) => {
  const m = /<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/.exec(html);
  if (!m) throw new Error('WTR-LAB: no page data');
  return JSON.parse(m[1]).props.pageProps;
};
const card = (s) => ({
  title: tokens(s.data?.title || s.slug),
  url: `${BASE}/en/novel/${s.raw_id}/${s.slug}`,
  cover: s.data?.image || null,
  chapters: s.chapter_count ?? null,
});
const ids = (url) => /\/novel\/(\d+)\/([^/?#]+)/.exec(url);
const esc = (p) => p.replace(/&/g, '&amp;').replace(/</g, '&lt;');

defineHtmlSource({
  id: 'wtrlab',
  name: 'WTR-LAB',
  baseUrl: BASE,
  lang: 'en',
  version: '1.0.0',
  api: 2,
  allowedDomains: ['wtr-lab.com', 'img.wtr-lab.com'],
  // Sign-in is a dialog on the site's pages.
  signInUrl: `${BASE}/en`,
  popularUrl: (page) => `${BASE}/en/novel-list?orderBy=view&order=desc&page=${page}`,
  searchUrl: (q) => `${BASE}/api/search#${q}`,
  filters: [
    { id: 'sort', label: 'Sort', kind: 'chips', options: SORTS.map(([id, label]) => ({ id, label })) },
    {
      id: 'status',
      label: 'Status',
      kind: 'chips',
      optional: true,
      options: [
        { id: 'ongoing', label: 'Ongoing' },
        { id: 'completed', label: 'Completed' },
        { id: 'hiatus', label: 'Hiatus' },
        { id: 'dropped', label: 'Dropped' },
      ],
    },
  ],
  browseUrl: (page, picked) =>
    `${BASE}/en/novel-list?orderBy=${picked.sort?.[0] || 'view'}&order=desc` +
    (picked.status?.[0] ? `&status=${picked.status[0]}` : '') +
    `&page=${page}`,
  // Search is one POST answering the 10 best matches; lists are the pages' own data, 10 a page.
  fetchList: (url) => {
    const q = /\/api\/search#(.*)$/.exec(url);
    if (!q) return bt.http.get(url);
    return bt.http.send(`${BASE}/api/search`, {
      headers: { 'Content-Type': 'application/json' },
      body: { text: decodeURIComponent(q[1]) },
    });
  },
  list: (body, url) => {
    if (url.includes('/api/search#')) return { novels: (JSON.parse(body).data || []).map(card), hasNext: false };
    const p = nextData(body);
    return { novels: (p.series || []).map(card), hasNext: (p.series || []).length >= 10 };
  },
  novelPage: (url) => {
    const [, raw, slug] = ids(url);
    const html = bt.http.get(url);
    const s = nextData(html).serie;
    const d = s.serie_data;
    const genres = bt.html.select(html, 'a[href*="novel-list?genre="] span').map((g) => g.text.trim());
    const tags = (nextData(html).tags || []).map((t) => t.title);
    const chapters = [];
    // 500 at a time, oldest first; locked (paid) ones left out.
    for (let start = 1; ; start += 500) {
      const batch = JSON.parse(bt.http.get(`${BASE}/api/chapters/${raw}?start=${start}&end=${start + 499}`)).chapters || [];
      for (const c of batch) {
        if (!c.locked) chapters.push({ title: tokens(c.title || c.name || `Chapter ${c.order}`), url: `${BASE}/en/novel/${raw}/${slug}/chapter-${c.order}` });
      }
      if (batch.length < 500) break;
    }
    return {
      title: tokens(d.data.title),
      author: d.data.author || d.author || null,
      cover: d.data.image || null,
      summary: tokens(d.data.description) || null,
      status: d.status === 1 ? 'Completed' : d.status === 0 ? 'Ongoing' : null,
      genres: [...genres, ...tags],
      chapterCount: s.raws?.find((r) => r.id == raw)?.chapter_count ?? d.chapter_count ?? null,
      rating: d.rating || null,
      ratingCount: d.total_rate || null,
      chapters,
    };
  },
  chapterText: (url) => {
    const m = /\/novel\/(\d+)\/[^/]+\/chapter-(\d+)/.exec(url);
    const r = JSON.parse(
      bt.http.send(`${BASE}/api/reader/get`, {
        headers: { 'Content-Type': 'application/json', Accept: 'application/json', Referer: url },
        body: { translate: 'ai', language: 'en', raw_id: +m[1], chapter_no: +m[2], retry: false, force_retry: false },
      }),
    );
    if (r.code === 1401) bt.needSignIn(r.error);
    if (!r.success || !r.content_url) throw new Error(`WTR-LAB: ${r.error || 'no translation for this chapter'}`);
    const c = JSON.parse(bt.http.get(BASE + r.content_url)).data?.data;
    if (!c?.body) return null;
    const terms = (c.glossary_data?.terms || []).map((t) => t[0]);
    const words = (p) => tokens(p).replace(/(?:wtr-lab\s+)?※(\d+)[⛬〓]/g, (t, i) => terms[+i] || t);
    return (Array.isArray(c.body) ? c.body : String(c.body).split(/\n+/))
      .map((p) => words(String(p)).trim())
      .filter(Boolean)
      .map((p) => `<p>${esc(p)}</p>`)
      .join('');
  },
});
