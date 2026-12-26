// Novgo (novgo.net), "AllNovelFull" in LNReader's ReadNovelFull family: FreeWebNovel-style list rows, NovelFull's
// /ajax-chapter-option for the whole chapter list.
const BASE = 'https://novgo.net';
const GENRES = [
  'Action', 'Adult', 'Adventure', 'Comedy', 'Drama', 'Eastern', 'Ecchi', 'Fan-fiction', 'Fantasy', 'Game',
  'Gender Bender', 'Harem', 'Historical', 'Horror', 'Isekai', 'Josei', 'Magical Realism', 'Martial Arts', 'Mature',
  'Mecha', 'Military', 'Mystery', 'Psychological', 'Reincarnation', 'Romance', 'School Life', 'Sci-fi', 'Seinen',
  'Shoujo', 'Shounen', 'Shounen Ai', 'Slice of Life', 'Smut', 'Sports', 'Supernatural', 'System', 'Tragedy',
  'Urban', 'Video Games', 'Wuxia', 'Xianxia', 'Xuanhuan', 'Yaoi', 'Yuri',
];
const pageQ = (page, sep = '?') => (page > 1 ? `${sep}page=${page}` : '');
// The novel page's facts: `<div class="item"><span title="Status"></span><div class="right">Ongoing</div></div>`.
const fact = (html, label) =>
  bt.html.select(html, 'div.m-imgtxt div.item').find((d) => d.html.includes(`title="${label}"`)) || null;

defineHtmlSource({
  id: 'novgo',
  name: 'Novgo',
  baseUrl: BASE,
  lang: 'en',
  version: '1.1.0',
  allowedDomains: ['novgo.net'],
  popularUrl: (page) => `${BASE}/most-popular${pageQ(page)}`,
  authorUrl: (name, page) => `${BASE}/author/${encodeURIComponent(name).replace(/%20/g, '+')}${page > 1 ? '?page=' + page : ''}`,
  searchUrl: (q, page) => `${BASE}/search?keyword=${q}${pageQ(page, '&')}`,
  filters: [
    {
      id: 'sort',
      label: 'Lists',
      kind: 'chips',
      disabledBy: ['genre'],
      options: [
        { id: 'most-popular', label: 'Most Popular' },
        { id: 'hot-novel', label: 'Hot' },
        { id: 'latest-release-novel', label: 'Latest Release' },
        { id: 'new-novel', label: 'New' },
        { id: 'completed-novel', label: 'Completed' },
      ],
    },
    // A genre replaces the list: the site has no sorted genre pages.
    { id: 'genre', label: 'Genres', kind: 'chips', optional: true, options: GENRES.map((g) => ({ id: g.replace(/ /g, '+'), label: g })) },
  ],
  browseUrl: (page, picked) => {
    const genre = picked.genre?.[0];
    return genre ? `${BASE}/genre/${genre}${pageQ(page)}` : `${BASE}/${picked.sort?.[0] || 'most-popular'}${pageQ(page)}`;
  },
  list: {
    item: 'div.ul-list1 div.li-row',
    link: 'h3.tit > a',
    cover: 'div.pic img',
    next: 'a[rel=next]',
  },
  novelPage: {
    title: 'div.m-desc h1.tit',
    author: 'div.m-imgtxt a[href^="/author/"]',
    cover: 'div.m-imgtxt div.pic img',
    summary: '#novel-summary-inner',
    status: (html) => fact(html, 'Status')?.text.trim(),
    genres: 'div.m-imgtxt a[href^="/genre/"]',
    rating: '#novel-score@data-avg',
    ratingScale: 5,
  },
  chapters: (url, html) => {
    const id = bt.html.selectFirst(html, '#list-chapter')?.attrs['data-novel-id'];
    if (!id) return [];
    return bt.html
      .select(bt.http.get(`${BASE}/ajax-chapter-option?novelId=${id}`), 'option')
      .map((o) => ({ title: o.text.trim(), url: bt.url.resolve(BASE, o.attrs.value) }));
  },
  content: '#chapter-content',
});
