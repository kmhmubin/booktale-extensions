// Asianovel (asianovel.net), after LNReader's plugin: a Fictioneer WordPress site. Lists are story cards
// (`stories/page/N/?orderby=`; genre pages can't be sorted), the novel page holds every chapter.
const BASE = 'https://www.asianovel.net';
const GENRES = [
  ['action', 'Action'], ['adult', 'Adult'], ['adventure', 'Adventure'], ['boylove', 'BL'], ['comedy', 'Comedy'],
  ['drama', 'Drama'], ['ecchi', 'Ecchi'], ['fantasy', 'Fantasy'], ['gender-bender', 'Gender Bender'],
  ['girllove', 'GL'], ['harem', 'Harem'], ['historical', 'Historical'], ['horror', 'Horror'], ['josei', 'Josei'],
  ['martial-arts', 'Martial Arts'], ['mature', 'Mature'], ['mecha', 'Mecha'], ['mystery', 'Mystery'],
  ['psychological', 'Psychological'], ['romance', 'Romance'], ['school-life', 'School Life'], ['sci-fi', 'Sci-fi'],
  ['seinen', 'Seinen'], ['shoujo-ai', 'Shoujo Ai'], ['shounen', 'Shounen'], ['shounen-ai', 'Shounen Ai'],
  ['slice-of-life', 'Slice of Life'], ['smut', 'Smut'], ['sports', 'Sports'], ['supernatural', 'Supernatural'],
  ['tragedy', 'Tragedy'], ['wuxia', 'Wuxia'], ['xianxia', 'Xianxia'], ['xuanhuan', 'Xuanhuan'], ['yaoi', 'Yaoi'],
  ['yuri', 'Yuri'],
];
const pageP = (page) => (page > 1 ? `page/${page}/` : '');

defineHtmlSource({
  id: 'asianovel',
  name: 'Asianovel',
  baseUrl: BASE,
  lang: 'en',
  version: '1.1.0',
  allowedDomains: ['asianovel.net'],
  popularUrl: (page) => `${BASE}/stories/${pageP(page)}?orderby=likes`,
  searchUrl: (q, page) => `${BASE}/${pageP(page)}?s=${q}&post_type=fcn_story`,
  filters: [
    {
      id: 'sort',
      label: 'Sort By',
      kind: 'chips',
      disabledBy: ['genre'],
      options: [
        { id: 'likes', label: 'Most Liked' },
        { id: 'updated', label: 'Updated' },
        { id: 'newest', label: 'Newest' },
        { id: 'title', label: 'Title A-Z' },
      ],
    },
    { id: 'genre', label: 'Genres', kind: 'chips', optional: true, options: GENRES.map(([id, label]) => ({ id, label })) },
  ],
  browseUrl: (page, picked) => {
    const genre = picked.genre?.[0];
    return genre ? `${BASE}/genre/${genre}/${pageP(page)}` : `${BASE}/stories/${pageP(page)}?orderby=${picked.sort?.[0] || 'likes'}`;
  },
  list: {
    item: 'article.fcv3-card',
    link: 'a.fcv3-card__link',
    title: '.fcv3-card__title',
    cover: 'img',
    next: 'a.next.page-numbers',
  },
  novelPage: {
    title: 'h1.story__identity-title',
    author: '.story__identity-meta a.author',
    cover: 'img.story__thumbnail-image',
    summary: (html) =>
      bt.html
        .select(html, 'section.story__summary > p, section.story__summary > div:not(.yarpp) > p')
        .map((p) => p.text.trim())
        .filter(Boolean)
        .join('\n\n'),
    status: (html) => {
      const c = bt.html.selectFirst(html, '.story__status')?.attrs.class || '';
      return /_completed/.test(c) ? 'Completed' : /_ongoing/.test(c) ? 'Ongoing' : /_hiatus/.test(c) ? 'Hiatus' : /_cancel/.test(c) ? 'Cancelled' : null;
    },
    genres: '.story__taxonomies a[href*="/genre/"]',
  },
  chapters: (url, html) =>
    bt.html.select(html, 'li.chapter-group__list-item a.chapter-group__list-item-link').map((a) => ({
      // Some titles keep a Markdown heading mark ("### Chapter 1").
      title: a.text.trim().replace(/^#+\s*/, ''),
      url: bt.url.resolve(BASE, a.attrs.href),
    })),
  // Affiliate cards sit between paragraphs, hidden on the page.
  content: (html) => {
    const box = bt.html.selectFirst(html, 'section#chapter-content div.chapter-formatting') || bt.html.selectFirst(html, 'section#chapter-content');
    return box?.html.replace(/<(script|style|aside|form|iframe)[\s\S]*?<\/\1>/g, '').replace(/(<p[^>]*>)\s*#{1,6}\s+/g, '$1').replace(/<div[^>]*(asku-|data-asku-slot)[\s\S]*?<\/div>/g, '');
  },
});
