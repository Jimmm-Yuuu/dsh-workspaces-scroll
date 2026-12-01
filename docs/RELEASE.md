# Release checklist

## 0.1.3

- 只带 README 的图片修复。0.1.2 在 `2026-12-01T09:06:23Z` 发布，早于 jsDelivr 那次提交（`52fa83d`），所以 0.1.2 的 tarball 里 README 仍是相对路径，npm 页两张 GIF 依然是坏图。0.1.3 与 0.1.2 内容相同，只把两个 README 的图片换成绝对地址。
- 再次确认 tarball 只有 16 个文件，`screenshots.json` 不进包（它只给目录与市场从仓库取图）。

## 0.1.2

- 声明 `engines.dsh`：`>=0.2.2-rc.1 <0.3.0-0`。市场卡片此前显示「未声明宿主要求」，因为已发布的 `package.json` 没有这个字段；目录的 npm 探测会读取它，发布后卡片显示成这个范围，不需要再改目录条目。
- 判定用 node-semver 实测：`0.2.2-rc.1`、`0.2.2-rc.5`、`0.2.2`、`0.2.3` 匹配；`0.2.1`、`0.3.0-0`、`0.3.0-rc.1`、`0.3.0` 不匹配。上界写成 `0.3.0-0` 而不是 `0.3.0`，是为了在 `includePrerelease` 语义下也排除 0.3.0 的预发布版。
- README 里的两张 GIF 从相对路径改成 jsDelivr 绝对地址：npm 页不解析相对路径，之前那里显示坏图。仓库同时新增 `screenshots.json`，用相对路径指向 `docs/` 的两张 GIF——目录与市场从 README 抽图时会跳过第三方域名，改用这份声明。
- 只改清单、README 与文档：插件代码、配置项与行为与 0.1.1 相同。

## 0.1.1

- README 改成中文，开篇就是「让 DSH 里的 AI 装 / 图形界面 / 命令行」三条快速安装和一段快速使用；npm 上的描述同步成中文。
- 新增 `README.en.md` 英文版，两个文件顶部互相切换；`files` 已把它一起打包。
- 去掉 README 顶部的 front matter：npm 会把它当正文显示在包页顶部。
- 只改文档和描述，插件代码、配置项与行为与 0.1.0 相同。

## Package

- `dsh-workspaces-scroll@0.1.3`, MIT, bundle patch + web client half, one Host
  setting (`rows`: 5 by default, 3–99, or -1 for the original sidebar) and its own
  settings tab.
- `engines.dsh` is `>=0.2.2-rc.1 <0.3.0-0`; nothing below that bound has been
  tested, and 0.3.0 prereleases are excluded on purpose.
- Contents verified with `npm pack`: 16 files, about 1.6 MB packed; the
  two demo GIFs (1.4 MB and 0.44 MB) are most of it.
- Host half imports `@deepseek-ai/schemastery` (`^3.19.0`) for the Config schema;
  validating `{}` fills the default 5, `-1` and every integer in 3–99 pass, and
  out-of-range values are rejected at activation.

## Verified on the running installation

DSH Desktop 0.2.2-rc.5, page at 150% scaling, two Workspaces (one with 48 Sessions):

- One window per expanded Workspace: the configured rows (five by default) exactly
  visible, the window's own scrollbar, `scrollbar-gutter: stable`. The height is
  measured from the shipped header, one Session row and the real row gap, then
  tracked with a `ResizeObserver`, so a changed row height keeps the count exact
  instead of clipping.
- Header stays pinned while rows scroll (`position: sticky` on the hover-card
  anchor, `top: 0`).
- Wheel over a window scrolls only that window, both directions; the other
  windows keep their position. At either end the event is left alone and the
  sidebar column takes over as before.
- Every Session of the expanded Workspace is rendered and the shipped reveal
  control is gone.
- Disabling the bundle removes the style, the wheel listener, the observers, the
  animation frame and the marker; the sidebar returns to the shipped short list.

Settings, verified in the same session (number field with the browser steps):

- The plugin contributes a **Workspace windows** tab under Settings → Built-in
  plugins (the `settings.plugins.tab` list), and the tab renders the row-count
  number field with the stored value.
- Entering a number rewrites the plugin configuration and resizes the open windows
  at once: `6` was stored as `rows: 6` and produced six-row windows, and returning
  to the default `5` removed the override again, because the default is stored as
  absent.
- Entering `-1` annotated the control as **original setting** (原版设置) and gave the
  sidebar back its shipped list: the raised watermarks were dropped through each
  group's collapse control, so the five short rows and the **Show more** button
  returned; a later number switched the windows back on.
- With the Host half not yet reloaded (its Config still not volatile), the tab
  appears but reports that no configuration was found instead of showing a broken
  field.

Values above the six rows used in that run were not exercised end to end; the
3–99 range is enforced by the schema and the field's `min`/`max`. On this host the
measured geometry equals the constants (header 32, row 32, gap 2), so the measured
height matched the previous constant formula exactly.

Not covered: the search results panel, Workspace Tree grouping, the flat "In one
list" view, light theme, and narrow (390 px) sidebar states.

## Notes for the next release

The Client half hot-reloads on file changes. A changed Host half — including its
Config schema — only takes effect after the entry is reloaded: toggling
`include:workspaces-scroll` off and on through the plugin manager reloads it live,
and a restart does the same.

## Upload

- The manifest carries `repository`, `homepage` and `bugs` for
  `https://github.com/Jimmm-Yuuu/dsh-workspaces-scroll`, and the repository is
  pushed to that remote.
- `npm publish` from this directory (unscoped name, so `--access public` is not
  needed).
- Open one entry in the `awesome-dsh-plugin` registry (PR against that repo; it
  is the catalog the market reads, usually picked up within a day):

   > workspaces-scroll — every sidebar workspace gets its own scrolling session
   > window with a pinned header, replacing the Show more control; the row count is
   > a setting. npm: `dsh-workspaces-scroll`, repo: `https://github.com/<you>/dsh-workspaces-scroll`

## Installing locally from this directory

```sh
dsh plugin --profile <profile> add "link:<path-to-checkout>/dsh-workspaces-scroll"
```

The profile lists the package in `dependencies` and `dsh.profile.bundles`; the
client half hot-reloads on file changes while the page is open, the Host half
needs a reload. Renaming the package again means repeating that step, because pnpm
keys the link by name; a stale `pnpm-lock.yaml` is harmless at runtime and is
repaired by the next `dsh plugin --profile <profile> install`.

## Identity notes

- `client.js` registers the client module under the package name; it must match
  `package.json` and the `name` in `cordis.patch.yml`.
- The Host half hands `rows` to the page as
  `globalThis.__DSH_WORKSPACES_SCROLL__.rows` through the
  `webserver/index-inject` table; the Client half falls back to five rows when
  that global is absent, so a Host-half failure degrades instead of breaking.
- The settings tab writes through `ctx.remote.settings` (`describe`/`mutate`) and
  needs the injected `remote` and `remote.settings` services; the DOM behavior does
  not, so a missing settings transport only costs the tab.
- `engines.dsh` is declared as `>=0.2.2-rc.1 <0.3.0-0`: the plugin is verified on
  0.2.2-rc.5, so the lower bound is the first 0.2.2 prerelease, and the upper bound
  is `0.3.0-0` so no 0.3.0 prerelease matches either. The plugin still degrades to
  doing nothing when the markers it drives change; the range only states what has
  been tested, so the market can show a host requirement instead of none.
