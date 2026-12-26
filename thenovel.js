// TheNovel (thenovel.net), after Xreader's config: a Next.js site. Lists and novel pages are plain HTML; chapter pages
// sit behind a Cloudflare check (the app's browser passes it once). Data rides the pages' flight stream
// (`self.__next_f.push([1, "…"])`): the novel's groupedChapters and the chapter's text chunk.
const BASE = 'https://thenovel.net';
/** The page's flight stream, joined and unescaped. */
const flight = (html) => {
  let out = '';
  const re = /self\.__next_f\.push\(\[1,"((?:[^"\\]|\\.)*)"\]\)/g;
  for (let m; (m = re.exec(html)); ) {
    try {
      out += JSON.parse(`"${m[1]}"`);
    } catch (e) {}
  }
  return out;
};
/** The JSON array that follows `"key":` in `text`. */
const arrayAfter = (text, key) => {
  const i = text.indexOf(`"${key}":[`);
  if (i < 0) return null;
  let depth = 0, inStr = false;
  for (let j = i + key.length + 3; j < text.length; j++) {
    const c = text[j];
    if (inStr) {
      if (c === '\\') j++;
      else if (c === '"') inStr = false;
    } else if (c === '"') inStr = true;
    else if (c === '[') depth++;
    else if (c === ']' && --depth === 0) return JSON.parse(text.slice(i + key.length + 3, j + 1));
  }
  return null;
};

defineHtmlSource({
  id: 'thenovel',
  name: 'TheNovel',
  baseUrl: BASE,
  lang: 'en',
  version: '1.0.0',
  allowedDomains: ['thenovel.net'],
  popularUrl: (page) => `${BASE}/browse${page > 1 ? '?page=' + page : ''}`,
  searchUrl: (q, page) => `${BASE}/browse?q=${q}${page > 1 ? '&page=' + page : ''}`,
  filters: [
    {
      id: 'type',
      label: 'Type',
      kind: 'chips',
      optional: true,
      options: [
        { id: 'web_novel', label: 'Web Novel' },
        { id: 'light_novel', label: 'Light Novel' },
        { id: 'original', label: 'Original' },
      ],
    },
  ],
  browseUrl: (page, picked) => `${BASE}/browse?${picked.type?.[0] ? 'type=' + picked.type[0] + '&' : ''}page=${page}`,
  list: {
    item: 'a.group[href^="/novel/"]',
    link: 'a.group',
    title: 'h3',
    cover: 'img',
  },
  novelPage: {
    title: 'h1',
    summary: (html) => bt.html.selectFirst(html, 'meta[property="og:description"]')?.attrs.content,
    cover: 'img[alt][src*="cover"]',
  },
  // ponytail: the page carries the first and latest ~50 chapters; chapter URLs run by number, so the ones between
  // are filled in as "Chapter N" (gaps in the site's numbering would 404). Add a full-list source if one appears.
  chapters: (url, html) => {
    const slug = /\/novel\/([^/?#]+)/.exec(url)[1];
    const rows = arrayAfter(flight(html), 'groupedChapters') || [];
    if (!rows.length) return [];
    const known = new Map(rows.map((r) => [r.chapterNumber, r.canonicalTitle]));
    const nums = rows.map((r) => r.chapterNumber);
    const out = [];
    for (let n = Math.min(...nums); n <= Math.max(...nums); n++) {
      out.push({ title: known.get(n) || `Chapter ${n}`, url: `${BASE}/novel/${slug}/chapter/${n}` });
    }
    return out;
  },
  // The text is the stream's longest text chunk (`<id>:T<hex length>,<text>`).
  content: (html) => {
    const parts = flight(html).split(/(?:^|\n)[0-9a-z]+:T[0-9a-f]+,/).slice(1);
    const text = parts.sort((a, b) => b.length - a.length)[0];
    if (!text) return null;
    if (/<p[\s>]/.test(text)) return text;
    return text
      .split(/\n+/)
      .map((t) => t.trim())
      .filter(Boolean)
      .map((t) => `<p>${t.replace(/&/g, '&amp;').replace(/</g, '&lt;')}</p>`)
      .join('\n');
  },
});
