# dsh-workspaces-scroll

[简体中文](README.md) · **English**

[![npm version](https://img.shields.io/npm/v/dsh-workspaces-scroll.svg)](https://www.npmjs.com/package/dsh-workspaces-scroll)
[![license](https://img.shields.io/npm/l/dsh-workspaces-scroll.svg)](LICENSE)

DeepSeek Harness plugin. **Every expanded workspace in the left sidebar gets its own scrollable session window**: the workspace header stays pinned at the top, that workspace's history scrolls inside the window, each window carries its own scrollbar, and no scrollbar spans two workspaces. The shipped **Show more** control no longer appears. The row count is a setting, five rows by default.

![Three workspaces, each scrolling its own session window](https://cdn.jsdelivr.net/gh/Jimmm-Yuuu/dsh-workspaces-scroll@main/docs/preview-00.gif)

## Install

Any of the three routes.

**① Ask the AI inside DSH** — send this to the model in a conversation:

> Install the `dsh-workspaces-scroll` plugin from npm, then restart the host.

**② In the app** — open **Plugins → Add plugin**, enter `dsh-workspaces-scroll`, click **Install**, and restart the host when it asks.

**③ From the command line** —

```sh
dsh plugin --profile <profile> add dsh-workspaces-scroll
```

Desktop uses the bundled CLI and the `desktop` profile; on the web version use `web`. Requires DSH 0.2.2-rc.1 or later (verified on DSH Desktop 0.2.2-rc.5); the plugin claims nothing when a release renames the sidebar markers, so the sidebar falls back to its own short list instead of a window it cannot fill.

## Quick use

1. Expand any workspace in the left sidebar: it is now a fixed-height window with the workspace header left where it was.
2. Hover the workspace's session rows and scroll: only that window moves, and dragging its own scrollbar does the same. Once the window reaches either end, further scrolling moves the sidebar column as before.
3. To change the window height: **Settings → Built-in plugins → Workspace windows**, enter a row count.

![The Workspace windows settings tab](https://cdn.jsdelivr.net/gh/Jimmm-Yuuu/dsh-workspaces-scroll@main/docs/preview-01.gif)

## Settings

One setting: **Session rows per workspace window**, five by default.

- **In DSH**: **Settings → Built-in plugins → Workspace windows**. The field has the browser's own up/down steps: `3`–`99` sets the window height, and `-1` is the **original setting** — no window at all, the sidebar keeps its short list and its **Show more** button. A change applies to the open windows immediately.
- **In the profile patch**, as the row's `config`:

```yaml
- insert:
    - id: workspaces-scroll
      name: dsh-workspaces-scroll
      config:
        rows: 8
```

The window height is derived, not set directly: it is measured from the shipped list itself — the pinned header, one Session row's real height and the real gap between two rows — and multiplied by the configured count, so a host or theme that changes the row height keeps exactly that many rows in view instead of clipping. On the current host the rows are `32px` tall, `2px` apart, under a `32px` header, so five rows give `32 + 5×32 + 4×2 = 200px`. A field change rewrites the plugin configuration and resizes the windows at once; every later page load reads the stored value from the Host. A non-default value lives in the profile patch, a value equal to the default is stored as absent.

## Behavior

- Every expanded Workspace shows a window of the configured height plus its header. The window does not grow with the history.
- The workspace header stays pinned while its Session rows scroll beneath it, and the window has its own scrollbar: wheel over that Workspace's rows in either direction, or drag that window's bar. Once the window reaches an end, further scrolling moves the sidebar column as before.
- Workspaces stay separate, one below another; no scrollbar spans two of them. Folding, renaming, creating a session in, or reordering a Workspace behaves as before.
- **Show more** no longer appears; every Session of an expanded Workspace is already in its window.
- Search keeps its own full-height result panel; the windows apply to the browsing list only.

## Known limitations

- Every Session of every expanded Workspace is rendered inside its window, so a Workspace with a very long history costs more rows and more fill frames than the shipped short list, even though only the configured rows are visible. The fill runs one batch per animation frame.
- The window does not scroll the active Session into view on its own; if that Session sits below the visible rows, open the window and scroll to it, the same as the shipped sidebar.
- Dragging a Workspace to reorder it still works, but the insertion line drawn at the section's top or bottom edge is clipped by the window's own overflow.
- Workspace Tree grouping nests child Workspaces inside the parent's section, so a child that is itself capped scrolls inside the parent's window. Sibling grouping, the default, has one window per Workspace.
- The one-list view (`Group by: In one list`) has no Workspace sections, so it keeps its own layout without per-workspace windows.
- The plugin relies on the shipped browser's markers: the list seat (`data-sidebar-list-area`), the `data-row-key` values of the Workspace, Session and reveal rows, and `aria-expanded` on the reveal control. It claims the list only while that control is recognizable, and it drops the claim again if the control stops revealing rows, so a DSH release that renames or repurposes them leaves the sidebar with its own short list instead of a window it cannot fill.
- It writes one style rule and one marker attribute; no markup, no storage, no application state.

## Turning it off

Disabling the bundle removes its style, its wheel listener, its observers, its animation frame and its marker; the sidebar returns to the short list with the **Show more** control.
