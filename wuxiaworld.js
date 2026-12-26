// WuxiaWorld (wuxiaworld.com), after LNReader's plugin. Lists and search are plain JSON (/api/novels); the novel,
// its chapter list and chapter text only come from the gRPC-web API at api2.wuxiaworld.com (protobuf messages in
// 5-byte frames), read here by a small protobuf decoder. Free chapters only: the API knows an account by an OIDC
// bearer token the site keeps in browser storage, not by cookies, so the app's Sign In (cookies) can't unlock paid
// chapters; they are left out of the list.
const BASE = 'https://www.wuxiaworld.com';
const API = 'https://api2.wuxiaworld.com/wuxiaworld.api.v2.';
const PAGE = 50;

// --- protobuf ---
const utf8 = (s) => {
  const out = [];
  for (const ch of s) {
    let c = ch.codePointAt(0);
    if (c < 0x80) out.push(c);
    else if (c < 0x800) out.push(0xc0 | (c >> 6), 0x80 | (c & 63));
    else if (c < 0x10000) out.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63));
    else out.push(0xf0 | (c >> 18), 0x80 | ((c >> 12) & 63), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63));
  }
  return out;
};
const text = (b) => {
  let out = '';
  for (let i = 0; i < b.length; ) {
    const x = b[i++];
    const n = x < 0x80 ? 0 : x < 0xe0 ? 1 : x < 0xf0 ? 2 : 3;
    let c = n ? x & (0x3f >> n) : x;
    for (let k = 0; k < n; k++) c = (c << 6) | (b[i++] & 63);
    out += String.fromCodePoint(c);
  }
  return out;
};
const varint = (n) => {
  const out = [];
  while (n > 127) {
    out.push((n % 128) | 128);
    n = Math.floor(n / 128);
  }
  out.push(n);
  return out;
};
// A message field: `str` (field, text), `msg` (field, bytes), `num` (field, number).
const str = (f, s) => msg(f, utf8(s));
const msg = (f, b) => [...varint(f * 8 + 2), ...varint(b.length), ...b];
const num = (f, n) => [...varint(f * 8), ...varint(n)];
/** `bytes` as `{ field: [value, …] }`: numbers for varints, byte lists for strings and nested messages. */
const decode = (b) => {
  const out = {};
  let i = 0;
  const v = () => {
    let r = 0, m = 1, x;
    do {
      x = b[i++];
      r += (x & 127) * m;
      m *= 128;
    } while (x & 128);
    return r;
  };
  while (i < b.length) {
    const key = v();
    const [f, w] = [Math.floor(key / 8), key % 8];
    let val;
    if (w === 0) val = v();
    else if (w === 2) {
      const n = v();
      val = b.slice(i, i + n);
      i += n;
    } else if (w === 1) (val = b.slice(i, i + 8)), (i += 8);
    else if (w === 5) (val = b.slice(i, i + 4)), (i += 4);
    else break;
    (out[f] = out[f] || []).push(val);
  }
  return out;
};
const first = (m, f) => m[f]?.[0];
const s = (m, f) => (m[f]?.[0] ? text(m[f][0]) : null);
// google.protobuf.StringValue: field 1 of a wrapper message.
const wrapped = (m, f) => (m[f]?.[0] ? s(decode(m[f][0]), 1) : null);
/** One gRPC-web call: the request message's bytes in, the reply message decoded (null when empty). */
const call = (method, body) => {
  const frame = [0, ...[24, 16, 8, 0].map((sh) => Math.floor(body.length / 2 ** sh) & 255), ...body];
  const r = bt.http.send(API + method, {
    headers: { 'Content-Type': 'application/grpc-web+proto', 'X-Grpc-Web': '1' },
    body: frame,
    binary: true,
  });
  if (r.length < 5 || r[0] !== 0) return null;
  const n = r[1] * 2 ** 24 + r[2] * 65536 + r[3] * 256 + r[4];
  return decode(r.slice(5, 5 + n));
};
// --- end protobuf ---

/**
 * A chapter (list item or reply) the reader can have in full: free (field 20 → 1, a BoolValue), or unlocked for the
 * account (relatedUserInfo, field 16 → isChapterUnlocked, field 1; only with a bearer token). Anything else is paid,
 * and GetChapter sends only a teaser (Martial World past chapter ~55, 26 Dec 2026).
 */
const readable = (c) => {
  const bool = (f) => {
    const b = first(c, f) && decode(first(c, f));
    const v = b && first(b, 1);
    return typeof v === 'number' ? v === 1 : !!(v && first(decode(v), 1));
  };
  return bool(20) || bool(16);
};
const novel = (slug) => {
  const r = call('Novels/GetNovel', str(2, slug));
  return r && first(r, 1) ? decode(first(r, 1)) : null;
};
const slugOf = (url) => /\/novel\/([^/?#]+)/.exec(url)?.[1];

defineHtmlSource({
  id: 'wuxiaworld',
  name: 'WuxiaWorld',
  baseUrl: BASE,
  lang: 'en',
  version: '1.0.2',
  api: 2,
  allowedDomains: ['wuxiaworld.com', 'www.wuxiaworld.com', 'api2.wuxiaworld.com', 'cdn.wuxiaworld.com'],
  popularUrl: (page) => `${BASE}/api/novels?page=${page}`,
  searchUrl: (q) => `${BASE}/api/novels/search?query=${q}`,
  list: (body, url) => {
    const d = JSON.parse(body);
    const page = +(/page=(\d+)/.exec(url)?.[1] || 1);
    return {
      novels: (d.items || []).map((n) => ({ title: n.name, url: `${BASE}/novel/${n.slug}`, cover: n.coverUrl || null })),
      hasNext: url.includes('/search') ? false : page * PAGE < (d.total || 0),
    };
  },
  novelPage: (url) => {
    const slug = slugOf(url);
    const n = novel(slug);
    if (!n) throw new Error(`WuxiaWorld: no novel ${slug}`);
    const id = first(n, 1);
    const plain = (h) => (h ? h.replace(/<\/p>\s*<p[^>]*>/g, '\n\n').replace(/<br\s*\/?>/g, '\n').replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').trim() : '');
    const groups = (call('Chapters/GetChapterList', num(1, id)) || {})[1] || [];
    const chapters = [];
    for (const g of groups) {
      for (const cb of decode(g)[6] || []) {
        const c = decode(cb);
        if (!readable(c)) continue;
        chapters.push({ title: s(c, 2), url: `${BASE}/novel/${slug}/${s(c, 3)}` });
      }
    }
    return {
      title: s(n, 2),
      author: wrapped(n, 13),
      cover: wrapped(n, 10),
      summary: [plain(wrapped(n, 8)), plain(wrapped(n, 9))].filter((s) => /\w/.test(s)).join('\n\n') || null,
      status: { 0: 'Completed', 1: 'Ongoing', 2: 'Hiatus' }[first(n, 4) ?? 0],
      genres: (n[16] || []).map(text),
      chapters,
    };
  },
  chapterText: (url) => {
    const [, novelSlug, chapterSlug] = /\/novel\/([^/]+)\/([^/?#]+)/.exec(url);
    // GetChapterRequest: chapterProperty (1) → slugs (2) → { novelSlug (1), chapterSlug (2) }.
    const r = call('Chapters/GetChapter', msg(1, msg(2, [...str(1, novelSlug), ...str(2, chapterSlug)])));
    const c = r && first(r, 1) && decode(first(r, 1));
    if (!c || !readable(c)) throw new Error('A paid WuxiaWorld chapter: Booktale reads its free chapters only.');
    // The body repeats the site's nav links and the chapter title as paragraphs: drop them.
    const title = s(c, 2).trim();
    return (wrapped(c, 5) || '').replace(/<p[^>]*>([\s\S]*?)<\/p>/g, (p, inner) => {
      const t = inner.replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').trim();
      return /^(previous|next) chapter$/i.test(t) || t === title ? '' : p;
    });
  },
});
