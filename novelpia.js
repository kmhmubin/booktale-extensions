// Novelpia Global (global.novelpia.com), from the site's own API at api-global.novelpia.com. Lists and chapter lists
// are open; every chapter needs a signed-in account (guests get no reading token, even for the free ones), and
// premium chapters need the account's subscription or tickets. Signed in, the site's TKEY cookie
// is traded at /v1/login/refresh for a LOGINAT token, sent as `Login-At` like the site does.
const BASE = 'https://global.novelpia.com';
const API = 'https://api-global.novelpia.com/v1';
const PAGE = 20;
const H = { Origin: BASE, Referer: `${BASE}/`, Accept: 'application/json' };
const get = (path, headers = {}) => {
  const r = JSON.parse(bt.http.send(`${API}${path}`, { method: 'GET', headers: { ...H, ...headers } }));
  return r;
};
const cover = (img) => (img ? (img.startsWith('//') ? 'https:' + img : img) : null);
const listUrl = (sort, page) => `${API}/novel/list?page=${page}&rows=${PAGE}&sort_col=${sort}`;
const noOf = (url) => /\/novel\/(\d+)/.exec(url)?.[1];
/** The `Login-At` token for the signed-in account, or null when signed out. */
const loginAt = () => {
  const tkey = bt.http.cookie(BASE, 'TKEY');
  if (!tkey) return null;
  const r = get('/login/refresh', { Cookie: `TKEY=${tkey};` });
  return r.result?.LOGINAT || null;
};

defineHtmlSource({
  id: 'novelpia',
  name: 'Novelpia',
  baseUrl: BASE,
  lang: 'en',
  version: '1.0.0',
  api: 2,
  allowedDomains: ['global.novelpia.com', 'api-global.novelpia.com', 'gn.novelpia.com'],
  // Sign-in is a dialog on the home page.
  signInUrl: BASE,
  popularUrl: (page) => listUrl('count_view', page),
  searchUrl: (q, page) => `${API}/novel/search?search_type=all&search_val=${q}&page=${page}&rows=${PAGE}`,
  filters: [
    {
      id: 'sort',
      label: 'Sort By',
      kind: 'chips',
      options: [
        { id: 'count_view', label: 'Most Viewed' },
        { id: 'count_good', label: 'Most Liked' },
        { id: 'update_dt', label: 'Updated' },
        { id: 'reg_dt', label: 'New' },
      ],
    },
  ],
  browseUrl: (page, picked) => listUrl(picked.sort?.[0] || 'count_view', page),
  fetchList: (url) => bt.http.send(url, { method: 'GET', headers: H }),
  list: (body, url) => {
    const list = JSON.parse(body).result?.list || [];
    return {
      novels: list.map(({ novel: n }) => ({ title: n.novel_name, url: `${BASE}/novel/${n.novel_no}`, cover: cover(n.novel_img) })),
      hasNext: list.length === PAGE,
    };
  },
  novelPage: (url) => {
    const no = noOf(url);
    const r0 = get(`/novel?novel_no=${no}`).result || {};
    const n = r0.novel;
    if (!n) throw new Error(`Novelpia: no novel ${no}`);
    const chapters = [];
    for (let page = 1; page < 100; page++) {
      const r = get(`/novel/episode/list?novel_no=${no}&page=${page}&rows=500&sort=ASC`).result || {};
      const l = r.list || [];
      chapters.push(...l.map((e) => ({ title: e.epi_title || `Chapter ${e.epi_num}`, url: `${BASE}/viewer/${e.episode_no}` })));
      if (l.length < 500 || chapters.length >= (r.total_count || 0)) break;
    }
    return {
      title: n.novel_name,
      author: (r0.writer_list || []).map((w) => w.writer_name).join(', ') || null,
      cover: cover(n.novel_img),
      summary: n.novel_story || null,
      status: n.flag_complete ? 'Completed' : 'Ongoing',
      genres: (r0.tag_list || []).map((t) => t.tag_name),
      chapters,
    };
  },
  chapterText: (url) => {
    const ep = /\/viewer\/(\d+)/.exec(url)[1];
    const at = loginAt();
    if (!at) bt.needSignIn('Novelpia chapters need a signed-in Novelpia account.');
    const auth = { 'Login-At': at };
    const t = get(`/novel/episode?episode_no=${ep}`, auth).result?._t;
    if (!t) bt.needSignIn('Your Novelpia account cannot open this chapter.');
    const d = get(`/novel/episode/content?_t=${encodeURIComponent(t)}`, auth).result?.data;
    const html = d && [d.epi_content, d.epi_content2, d.epi_content3, d.epi_content4].filter(Boolean).join('\n');
    if (!html) bt.needSignIn('Your Novelpia account cannot open this chapter.');
    return html;
  },
});
