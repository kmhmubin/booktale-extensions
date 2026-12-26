// WoopRead (woopread.com), after Xreader's config: a Next.js site with a small catalogue (/browse, 20 a page). The
// novel page's flight data (RSC, escaped JSON in the HTML) carries the whole chapter list.
const BASE = 'https://woopread.com';
// Next.js image proxy URLs (`/_next/image?url=<real>&w=…`) → the real image.
const unwrap = (src) => {
  const real = /[?&]url=([^&]+)/.exec(src.replace(/&amp;/g, '&'))?.[1];
  return real ? decodeURIComponent(real) : src;
};
// Facts as `<span>Status:</span> <span>Completed</span>`.
const fact = (html, label) => new RegExp(`>${label}(?:<!-- -->)?:</span>\\s*<span>([^<]+)</span>`).exec(html)?.[1]?.trim() || null;

defineHtmlSource({
  id: 'woopread',
  name: 'WoopRead',
  baseUrl: BASE,
  lang: 'en',
  version: '1.0.0',
  allowedDomains: ['woopread.com', 'imgcdn.woopread.com'],
  popularUrl: (page) => `${BASE}/browse?sortBy=Popular&page=${page}`,
  // The search API answers one list of title matches.
  searchUrl: (q) => `${BASE}/api/search?q=${q}`,
  filters: [
    {
      id: 'sort',
      label: 'Sort By',
      kind: 'chips',
      options: [
        { id: 'Popular', label: 'Popular' },
        { id: 'Rating', label: 'Rating' },
        { id: 'Updated', label: 'Updated' },
        { id: 'New', label: 'New' },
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
  ],
  browseUrl: (page, picked) =>
    `${BASE}/browse?sortBy=${picked.sort?.[0] || 'Popular'}${picked.status?.[0] ? '&status=' + picked.status[0] : ''}&page=${page}`,
  list: (body, url) => {
    if (url.includes('/api/search')) {
      const d = JSON.parse(body);
      return { novels: (d.novels || []).map((n) => ({ title: n.title, url: `${BASE}/series/${n.slug}`, cover: n.cover || null })), hasNext: false };
    }
    const novels = bt.html.select(body, 'a.block[href^="/series/"]').map((a) => {
      const src = bt.html.selectFirst(a.outer, 'img')?.attrs.src;
      return {
        title: bt.html.selectFirst(a.outer, 'h3')?.text.trim(),
        url: bt.url.resolve(BASE, a.attrs.href),
        cover: src ? unwrap(bt.url.resolve(BASE, src)) : null,
      };
    });
    const pages = /Page (?:<!-- -->)?(\d+)(?:<!-- -->)? of (?:<!-- -->)?(\d+)/.exec(body);
    return { novels: novels.filter((n) => n.title), hasNext: pages ? +pages[1] < +pages[2] : false };
  },
  fixCover: unwrap,
  novelPage: {
    title: 'h1',
    author: (html) => fact(html, 'Author'),
    cover: 'img.w-full.rounded-lg',
    summary: '#novel-description-content',
    status: (html) => fact(html, 'Status'),
    genres: 'a[href^="/browse?genres="]',
  },
  chapters: (url, html) => {
    const slug = /\/series\/([^/?#]+)/.exec(url)[1];
    const seen = new Set();
    const out = [];
    const re = /\\"title\\":\\"((?:[^"\\]|\\\\.|\\\\\\")*?)\\",\\"number\\":(\d+),\\"slug\\":\\"([^"\\]+)\\"/g;
    for (let m; (m = re.exec(html)); ) {
      if (seen.has(m[3])) continue;
      seen.add(m[3]);
      let title = m[1].replace(/\\(.)/g, '$1');
      try {
        title = JSON.parse(`"${title}"`);
      } catch (e) {}
      out.push({ n: +m[2], title, url: `${BASE}/series/${slug}/${m[3]}` });
    }
    return out.sort((a, b) => a.n - b.n).map(({ title, url }) => ({ title, url }));
  },
  content: (html) =>
    bt.html
      .select(html, 'main div[id^="chapter-"] div[data-paragraph-index]')
      .map((p) => `<p>${p.html.replace(/<\/?(div|span)[^>]*>/g, '')}</p>`)
      .join('\n'),
});
