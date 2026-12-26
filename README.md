# Booktale Extensions

Source plugins for [Booktale](https://github.com/kmhmubin/booktale). Each `<id>.js` teaches the app one website:
how to list, search and open its novels and read its chapters. `index.json` lists them, signed with Booktale's
key (`index.json.sig`); the app installs only plugins whose bytes match it.

Booktale ships with no sources. To use these, add this repository in the app:
**Browse › Extensions › Repositories › Add Repository** and paste `github.com/kmhmubin/booktale-extensions`.

## Writing a plugin

A plugin calls `defineHtmlSource({...})` with the site's URLs and CSS selectors; see any file here, and
`docs/sources.md` in the app repo for the full API (`bt.http`, `bt.html`, `bt.url`). Set `nsfw: true` for a
mostly adult site. Bump `version` with every change so installed copies update.

Plugins that set `api: 2` can also use `bt.http.send(url, {method, headers, body, binary})` for JSON or gRPC-web
APIs, `bt.http.cookie(url, name)` for a token the site keeps in a cookie after Sign In, `fetchList(url)` for list
pages a plain GET can't reach, and `bt.needSignIn(message)` when a chapter needs an account (set `signInUrl`; the
app then offers Sign In instead of saving a cut-off chapter).

Logo: `tools/fetch_source_icon.py <id> <site url>` saves `icons/<id>.png`. Check it by eye.

## Testing

Install the CLI once (it runs plugins exactly as the app does):

```sh
cargo install --git https://github.com/kmhmubin/booktale booktale-cli
```

1. **Against the live site:** `booktale-cli test-sources <id>.js` runs list, search, novel page and a chapter.
   `booktale-cli source-novel <id>.js <novel url>` loads one novel page (try a long one: the sandbox has 64 MB);
   `booktale-cli source-read <id>.js <chapter url>` prints one chapter's text.
2. **On a phone,** with a debug Booktale build connected over adb: run `tools/serve.sh`, then in the app
   **Extensions › Repositories › Add Developer Repository**. It lists this checkout as "Booktale (dev)";
   install or update from it like any repository. After editing a plugin, re-run `tools/serve.sh` and Refresh.
   Sites behind Cloudflare or a sign-in only work fully here, since the app can solve checks and keep cookies.

CI runs `tools/check_index.py` and the changed plugins against their sites on every pull request.

## Releasing

After testing, sign the index (maintainer only; the key never goes in the repo) and commit both files:

```sh
booktale-cli plugins-index . ~/.config/booktale/plugin-signing.key
python3 tools/check_index.py
```

Users get the update the next time the app refreshes its repositories.

## Licence

MIT or Apache-2.0, like Booktale.
