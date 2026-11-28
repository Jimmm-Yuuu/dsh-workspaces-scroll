---
description: "Client plugin that gives every workspace its own scrolling session window with its own scrollbar, replacing the Show more control; the row count is a setting."
kind: "package-reference"
---

# dsh-workspaces-scroll

## Install

The package is on npm: [`dsh-workspaces-scroll`](https://www.npmjs.com/package/dsh-workspaces-scroll) (`0.1.0`, MIT).

Install it into a DSH profile — the command resolves the package from the npm
registry and registers its bundle:

```sh
dsh plugin --profile <profile> add dsh-workspaces-scroll
```

Then restart the host and open **Settings → Built-in plugins → Workspace windows**.

To use a clone instead, open **Plugins → Add plugin** in DSH and pick that
directory: DSH links a local directory instead of copying it.

Installed on DSH Desktop 0.2.2-rc.5; the plugin claims nothing when a release
renames the markers it drives.

## Summary

The shipped sidebar browser keeps each expanded Workspace short by rendering the
first non-blank Sessions and putting the rest behind one **Show more** control at
the end of the group. This plugin replaces that control with a window per
Workspace: each expanded Workspace stays the configured number of Session rows
tall, keeps its header pinned at the top, and scrolls its whole history inside
itself with its own scrollbar.

![Three workspaces, each scrolling its own session window](docs/preview-00.gif)

Nothing else about the sidebar changes. The plugin adds no row markup and keeps no
state of its own: it reads one Host setting, drives the shipped control to render
the remaining rows, hides that control, and caps each Workspace's group section
while keeping its rows scrollable. Its only other surface is one tab in Settings.

## Settings

One setting, **Session rows per workspace window**, five by default:

- In DSH: **Settings → Built-in plugins → Workspace windows**. The value is a
  number field with the browser's own up/down steps: `3`–`99` sets the window
  height, and `-1` is the **original setting** — no window at all, the sidebar
  keeps its short list and its **Show more** button. A change applies to the open
  windows immediately.

![The Workspace windows settings tab: the row count and the original setting](docs/preview-01.gif)

- In the profile patch, as the row's `config`:

```yaml
- insert:
    - id: workspaces-scroll
      name: dsh-workspaces-scroll
      config:
        rows: 8
```

The window height is derived, not set directly: it is measured from the shipped
list itself — the pinned header, one Session row's real height and the real gap
between two rows — and multiplied by the configured count, so a host or theme that
changes the row height keeps exactly that many rows in view instead of clipping.
On the current host the rows are `32px` tall, `2px` apart, under a `32px` header,
so five rows give `32 + 5×32 + 4×2 = 200px`. A field change rewrites the plugin
configuration and resizes the windows at once; every later page load reads the
stored value from the Host. A non-default value lives in the profile patch, a value
equal to the default is stored as absent.

## Behavior

- Every expanded Workspace shows a window of the configured height plus its
  header. The window does not grow with the history.
- The workspace header stays pinned while its Session rows scroll beneath it, and
  the window has its own scrollbar: wheel over that Workspace's rows in either
  direction, or drag that window's bar. Once the window reaches an end, further
  scrolling moves the sidebar column as before.
- Workspaces stay separate, one below another; no scrollbar spans two of them.
  Folding, renaming, creating a session in, or reordering a Workspace behaves as
  before.
- **Show more** no longer appears; every Session of an expanded Workspace is
  already in its window.
- Search keeps its own full-height result panel; the windows apply to the
  browsing list only.

## Known limitations

- Every Session of every expanded Workspace is rendered inside its window, so a
  Workspace with a very long history costs more rows and more fill frames than the
  shipped short list, even though only the configured rows are visible. The fill
  runs one batch per animation frame.
- The window does not scroll the active Session into view on its own; if that
  Session sits below the visible rows, open the window and scroll to it, the same
  as the shipped sidebar.
- Dragging a Workspace to reorder it still works, but the insertion line drawn at
  the section's top or bottom edge is clipped by the window's own overflow.
- Workspace Tree grouping nests child Workspaces inside the parent's section, so a
  child that is itself capped scrolls inside the parent's window. Sibling
  grouping, the default, has one window per Workspace.
- The one-list view (`Group by: In one list`) has no Workspace sections, so it
  keeps its own layout without per-workspace windows.
- The plugin relies on the shipped browser's markers: the list seat
  (`data-sidebar-list-area`), the `data-row-key` values of the Workspace, Session
  and reveal rows, and `aria-expanded` on the reveal control. It claims the list
  only while that control is recognizable, and it drops the claim again if the
  control stops revealing rows, so a DSH release that renames or repurposes them
  leaves the sidebar with its own short list instead of a window it cannot fill.
- It writes one style rule and one marker attribute; no markup, no storage, no
  application state.

## Turning it off

Disabling the bundle removes its style, its wheel listener, its observers, its
animation frame and its marker; the sidebar returns to the short list with the
**Show more** control.
