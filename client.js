/**
 * Workspaces scroll — Client half.
 *
 * The shipped sidebar browser keeps each expanded Workspace short by rendering
 * only the first non-blank Sessions and hiding the rest behind one "Show more"
 * control. This module gives every Workspace its own fixed-height window over its
 * whole Session history, so each Workspace is browsed by scrolling inside itself
 * instead of clicking:
 *
 * - it raises every group's visible-row count through the shipped control, one
 *   batch per frame, until no rows are hidden (the shipped browser keeps owning
 *   the row state, ordering, actions and the reset a fold performs);
 * - it caps each Workspace's group section at the configured number of Session
 *   rows plus its pinned header and scrolls the rows inside it. Workspaces stay
 *   separate, one below another, and no scrollbar spans several of them.
 *
 * The row count is a Host setting that reaches the page as
 * `globalThis.__DSH_WORKSPACES_SCROLL__.rows`; five rows is the default and the
 * fallback when the Host half is absent. The same setting is editable from the
 * plugin's own tab in Settings → Plugins, which writes it back through the
 * settings Remote and resizes the windows right away.
 *
 * Every override is gated on a marker the module sets only after it has claimed
 * the list, so a DSH release that renames the shipped markers leaves the
 * sidebar's own behavior in place instead of hiding a control it cannot drive.
 */
window.__ModuleLoader__.load({
  id: 'dsh-workspaces-scroll',
  factory(require) {
    const React = require('react')
    const h = React.createElement

    /** The sidebar browser's always-mounted list seat; exists while the sidebar is open. */
    const LIST_AREA = '[data-sidebar-list-area]'
    /** The shipped per-group control that hides rows; `aria-expanded="false"` while it still does. */
    const OVERFLOW = 'button[data-row-key^="overflow:"]'
    /** Marker this module puts on the list seat once it is filled; CSS keys off it. */
    const FULL = 'data-dsh-session-list-full'
    /** One Workspace's section in the session tree: the block that owns its header row. */
    const GROUP = `[data-sidebar-list-area][${FULL}] [role="tree"] > div:has([data-row-key^="workspace:"])`
    /** Rows shown when no setting reaches the page; matches the Host half's default. */
    const DEFAULT_ROWS = 5
    /** Bounds the Host half also enforces. */
    const MIN_ROWS = 3
    const MAX_ROWS = 99
    /** Special value that hands the sidebar back its original short list. */
    const ORIGINAL_ROWS = -1
    /** One Session row, the pinned header, and the gap between two rows, in CSS pixels. */
    const ROW_HEIGHT = 32
    const HEADER_HEIGHT = 32
    const ROW_GAP = 2
    /** Settings namespace this plugin's row is registered under by the Host. */
    const SETTINGS_MATCH = 'workspaces-scroll'
    /** Locale namespace for the tab copy. */
    const LOCALE_NS = 'dsh-workspaces-scroll'

    /**
     * One window per Workspace. Every row is rendered (otherwise a scrollbar would
     * have nothing to scroll), but a Workspace stops growing at the configured
     * number of Session rows plus its header, and the header pins to the top while
     * those rows scroll beneath it. Its hover-card anchor wraps the header row as a
     * block, so that anchor takes the sticky position and carries the fill that
     * hides rows under it. Search results render no Workspace headers, so that view
     * keeps its own full-height layout, and the reveal control has no job left once
     * every row is rendered.
     */
    const STYLE = `
[data-sidebar-list-area][${FULL}] {
  --dsh-session-window-height: ${windowHeight(configuredRows() === ORIGINAL_ROWS ? DEFAULT_ROWS : configuredRows())}px;
}
${GROUP} {
  max-height: var(--dsh-session-window-height);
  overflow-y: auto;
  scrollbar-gutter: stable;
}
${GROUP} > :has(> [data-row-key^="workspace:"]) {
  position: sticky;
  top: 0;
  z-index: 1;
  background-color: var(--dsw-specific-sidebar-fill);
}
[data-sidebar-list-area][${FULL}] button[data-row-key^="overflow:"] {
  display: none !important;
}
`

    /** Row count the Host injected before the page mounted, clamped to the supported range. */
    function configuredRows() {
      const boot = globalThis.__DSH_WORKSPACES_SCROLL__
      const raw = boot !== null && typeof boot === 'object' ? boot.rows : undefined
      if (typeof raw !== 'number' || !Number.isFinite(raw)) return DEFAULT_ROWS
      return raw === ORIGINAL_ROWS ? ORIGINAL_ROWS : clampRows(raw)
    }

    /** Clamp an untrusted row count into the supported range. */
    function clampRows(rows) {
      const rounded = typeof rows === 'number' && Number.isFinite(rows) ? Math.round(rows) : DEFAULT_ROWS
      return Math.min(MAX_ROWS, Math.max(MIN_ROWS, rounded))
    }

    /** Window height that keeps `rows` Session rows visible below the pinned header. */
    function windowHeight(rows) {
      return HEADER_HEIGHT + rows * ROW_HEIGHT + (rows - 1) * ROW_GAP
    }

    /** Copy for the settings tab; registered through the Client locale service. */
    const LOCALE = {
      zh: {
        tab: '工作区窗口',
        label: '每个工作区显示的会话行数',
        hint: '填 3–99 之间的行数（可用上下箭头逐个调整）；填 -1 使用原版设置。改动立即生效。',
        original: '当前为原版设置：侧栏恢复自带的前几条会话和「展开其余」按钮。',
        originalBadge: '原版设置',
        missing: '没有读到插件配置，重启 DSH 后这里会出现设置项。',
      },
      en: {
        tab: 'Workspace windows',
        label: 'Session rows per workspace window',
        hint: 'Enter 3–99 (the arrows step by one); enter -1 for the original setting. Changes apply immediately.',
        original: 'Original setting: the sidebar keeps its short list and its Show more button.',
        originalBadge: 'Original setting',
        missing: 'Plugin configuration was not found. Restart DSH and this setting will appear.',
      },
    }

    /** Tab copy until the locale service binds; the component reads through this. */
    let translate = (key) => LOCALE.en[key] ?? key

    /** The "Show more" controls inside `root` that still hide rows. */
    function collapsedOverflow(root) {
      const found = []
      for (const button of root.querySelectorAll(OVERFLOW)) {
        if (button.getAttribute('aria-expanded') === 'false') found.push(button)
      }
      return found
    }

    /** The Workspace section that contains `target`, or null outside the session tree. */
    function groupAt(target) {
      if (!(target instanceof Element)) return null
      const tree = target.closest('[role="tree"]')
      if (tree === null) return null
      let node = target
      while (node !== null && node !== tree && node.parentElement !== tree) node = node.parentElement
      if (node === null || node === tree) return null
      return node.querySelector('[data-row-key^="workspace:"]') === null ? null : node
    }

    return {
      /**
       * Fill the session list into a scrolling window and contribute the settings tab.
       * @param ctx - Client root context; `effect` and `inject` own the resources.
       */
      apply(ctx) {
        let frame = 0
        let area = null
        let observer = null
        let guard = null
        let style = null
        let claimed = false
        let lastHidden = -1
        let lastRows = -1
        let stalled = 0
        /** Set when the shipped reveal control stops working; no re-claim until it is reset. */
        let revealBroken = false
        // Settings transport arrives with the injected context; the tab reads through it.
        let settingsRemote = null
        // alse while the setting asks for the original sidebar.
        let windowsEnabled = configuredRows() !== ORIGINAL_ROWS
        /** Configured rows for the open windows; -1 means the original sidebar. */
        let currentRows = configuredRows()

        // One batch per frame: a click reads the row count of the render its button
        // was mounted with, so the next batch needs that render to land first. The
        // pass ends when no group hides rows any more.
        //
        // Progress is measured by the rendered Session rows, because one click raises a
        // group's watermark by only five rows and keeps the same control mounted; only
        // when neither that count nor the control count moves does the reveal stop
        // working, and then the list is given back instead of being capped with its
        // rows still hidden.
        const pump = () => {
          frame = 0
          if (!windowsEnabled || revealBroken) return
          if (area === null || !area.isConnected) {
            if (!discover()) return
          }
          if (!claimed) {
            claimed = true
            area.setAttribute(FULL, '')
          }
          // Keep the window height on the current geometry: re-measure every batch, and
          // re-attach the observer when React has replaced the nodes it followed.
          applyMeasuredHeight()
          if (!geometryTargetsLive()) {
            untrackGeometry()
            trackGeometry()
          }
          const hidden = collapsedOverflow(area)
          if (hidden.length === 0) {
            lastHidden = 0
            lastRows = -1
            stalled = 0
            return
          }
          const rows = area.querySelectorAll('[data-row-key^="session:"]').length
          if (hidden.length === lastHidden && rows === lastRows) {
            if (++stalled > 4) {
              revealBroken = true
              untrackGeometry()
              release()
              return
            }
          } else {
            lastHidden = hidden.length
            lastRows = rows
            stalled = 0
          }
          for (const button of hidden) button.click()
          frame = requestAnimationFrame(pump)
        }

        /** Give the list back to the shipped browser, dropping the marker and the claim. */
        const release = () => {
          area?.removeAttribute(FULL)
          claimed = false
          lastHidden = -1
          lastRows = -1
          stalled = 0
        }
        /** Observe the header and one Session row so a size change re-measures the window. */
        let geometryObserver = null
        /** The two nodes the observer follows; they are replaced when React re-renders rows. */
        let geometryTargets = []

        /** The shipped geometry as it is laid out right now, with the constants as fallback. */
        const measureGeometry = () => {
          const fallback = { header: HEADER_HEIGHT, row: ROW_HEIGHT, gap: ROW_GAP }
          if (area === null || !area.isConnected) return fallback
          const sections = [...area.querySelectorAll('[role="tree"] > div')]
            .filter((node) => node.querySelector('[data-row-key^="workspace:"]') !== null)
          if (sections.length === 0) return fallback
          // Prefer a section that actually shows Session rows; a folded one only has its header.
          const section = sections.find((node) => node.querySelector('[data-row-key^="session:"]') !== null) ?? sections[0]
          const header = section.querySelector('[data-row-key^="workspace:"]')
          const rows = section.querySelectorAll('[data-row-key^="session:"]')
          const headerHeight = header === null ? fallback.header : (header.getBoundingClientRect().height || fallback.header)
          if (rows.length === 0) return { header: headerHeight, row: fallback.row, gap: fallback.gap }
          const first = rows[0].getBoundingClientRect()
          const rowHeight = first.height || fallback.row
          let gap = fallback.gap
          if (rows.length > 1) {
            const second = rows[1].getBoundingClientRect()
            const measured = second.top - first.top - rowHeight
            if (Number.isFinite(measured) && measured >= 0) gap = measured
          } else {
            const parsed = Number.parseFloat(getComputedStyle(section).rowGap)
            if (Number.isFinite(parsed)) gap = parsed
          }
          return { header: headerHeight, row: rowHeight, gap }
        }

        /**
         * Size the live windows from the measured rows instead of the constants, so a
         * taller or shorter Session row still keeps exactly `currentRows` rows in view.
         */
        const applyMeasuredHeight = () => {
          if (!windowsEnabled) return
          const geometry = measureGeometry()
          const height = `${geometry.header + currentRows * geometry.row + (currentRows - 1) * geometry.gap}px`
          for (const seat of document.querySelectorAll(LIST_AREA)) {
            if (seat.style.getPropertyValue('--dsh-session-window-height') !== height) {
              seat.style.setProperty('--dsh-session-window-height', height)
            }
          }
        }

        /** Re-measure whenever the header or a Session row changes size (font, zoom, theme). */
        const trackGeometry = () => {
          if (geometryObserver !== null || area === null || !area.isConnected) return
          const section = area.querySelector('[role="tree"] > div:has([data-row-key^="workspace:"])')
          if (section === null) return
          const targets = [section.querySelector('[data-row-key^="workspace:"]'), section.querySelector('[data-row-key^="session:"]')]
            .filter((node) => node !== null)
          if (targets.length === 0) return
          geometryObserver = new ResizeObserver(() => { requestAnimationFrame(applyMeasuredHeight) })
          geometryTargets = targets
          for (const target of targets) geometryObserver.observe(target)
        }

        /** Stop following the shipped geometry. */
        const untrackGeometry = () => {
          geometryObserver?.disconnect()
          geometryObserver = null
          geometryTargets = []
        }

        /** Whether the observed nodes are still in the document. */
        const geometryTargetsLive = () => geometryTargets.length > 0 && geometryTargets.every((node) => node.isConnected)

        /**
         * Hand the list back the way the shipped sidebar shows it: the collapse
         * affordance of every group drops its raised watermark, which brings back the
         * short list and its "Show more" button, then the claim comes off.
         */
        const restoreOriginal = () => {
          windowsEnabled = false
          untrackGeometry()
          if (area !== null && area.isConnected) {
            for (const button of area.querySelectorAll(OVERFLOW)) {
              if (button.getAttribute('aria-expanded') === 'true') button.click()
            }
          }
          release()
        }

        /**
         * Apply one configured row count to the open windows: a number resizes them,
         * -1 gives the original sidebar back.
         * @param rows - Configured rows or -1.
         */
        const applyRows = (rows) => {
          if (rows === ORIGINAL_ROWS) {
            restoreOriginal()
            return
          }
          windowsEnabled = true
          revealBroken = false
          currentRows = clampRows(rows)
          applyMeasuredHeight()
          trackGeometry()
          schedule()
        }

        const schedule = () => {
          if (frame === 0) frame = requestAnimationFrame(pump)
        }

        const watch = (next) => {
          if (next === area) return
          observer?.disconnect()
          untrackGeometry()
          area = next
          revealBroken = false
          claimed = false
          lastHidden = -1
          lastRows = -1
          stalled = 0
          observer = new MutationObserver(schedule)
          observer.observe(next, { childList: true, subtree: true })
          schedule()
        }

        /** Follow the list seat, which outlives the wide, rail and search states. */
        const discover = () => {
          const found = document.querySelector(LIST_AREA)
          if (found === null) return false
          watch(found)
          return true
        }

        /**
         * Scroll the Workspace window under the pointer. The sidebar's own wheel
         * hand-off only knows the list seat as its section scroller, so it swallows
         * the upward share of a gesture that belongs to a window; taking the gesture
         * here keeps both directions symmetric. Once the window has no room left the
         * event is left alone, so the hand-off or native scroll chaining moves the
         * sidebar column exactly as before.
         */
        const scrollWindow = (event) => {
          if (!windowsEnabled) return
          if (event.ctrlKey || event.defaultPrevented) return
          if (Math.abs(event.deltaX) > Math.abs(event.deltaY)) return
          // A remounted seat would have left the old observer behind; the gesture is
          // a free chance to follow the live one again.
          if (area === null || !area.isConnected) discover()
          const group = groupAt(event.target)
          if (group === null) return
          const delta = event.deltaMode === WheelEvent.DOM_DELTA_LINE
            ? event.deltaY * 16
            : event.deltaMode === WheelEvent.DOM_DELTA_PAGE ? event.deltaY * group.clientHeight : event.deltaY
          if (delta === 0) return
          const room = delta > 0
            ? group.scrollHeight - group.clientHeight - group.scrollTop
            : group.scrollTop
          if (room <= 0) return
          event.preventDefault()
          group.scrollTop += delta > 0 ? Math.min(room, delta) : Math.max(-room, delta)
        }

        ctx.effect(() => {
          // The style lands only after the observer is in place: if a future
          // release's markers move, nothing is hidden that this module cannot fill.
          discover()
          // The browser replaces the list seat when the sidebar switches between its
          // rail, wide and search states, and its own observer dies with the old node.
          // This document-level watch takes the module back to the live seat; it stays
          // idle whenever the seat it already watches is connected.
          guard = new MutationObserver(() => {
            if (area !== null && area.isConnected) return
            discover()
          })
          guard.observe(document.body, { childList: true, subtree: true })
          style = document.createElement('style')
          style.textContent = STYLE
          document.head.append(style)
          // Capture phase with a cancelable listener: it runs before the sidebar's
          // own hand-off, which bails out on a prevented event.
          document.addEventListener('wheel', scrollWindow, { capture: true, passive: false })
          return () => {
            document.removeEventListener('wheel', scrollWindow, { capture: true })
            style.remove()
            observer?.disconnect()
            guard?.disconnect()
            untrackGeometry()
            release()
            area = null
            observer = null
            guard = null
            if (frame !== 0) cancelAnimationFrame(frame)
            frame = 0
          }
        }, 'dsh-workspaces-scroll: session windows')

        /** Row-count tab rendered inside Settings → Plugins. */
        const RowCountTab = () => {
          const [state, setState] = React.useState({ status: 'loading', rows: DEFAULT_ROWS, revision: undefined, ns: undefined, error: null })
          const [draft, setDraft] = React.useState(String(DEFAULT_ROWS))
          const [saving, setSaving] = React.useState(false)

          React.useEffect(() => {
            let alive = true
            const load = async () => {
              try {
                const remote = settingsRemote
                if (remote === null) {
                  setState({ status: 'missing', rows: DEFAULT_ROWS, revision: undefined, ns: undefined, error: null })
                  return
                }
                const response = await remote.describe()
                if (!alive) return
                if (!response.ok) {
                  setState({ status: 'error', rows: DEFAULT_ROWS, revision: undefined, ns: undefined, error: response.error.message })
                  return
                }
                const row = response.value.namespaces.find((entry) => String(entry.ns).includes(SETTINGS_MATCH))
                if (row === undefined) {
                  setState({ status: 'missing', rows: DEFAULT_ROWS, revision: undefined, ns: undefined, error: null })
                  return
                }
                const storedRaw = Number(row.value?.rows ?? row.base?.rows ?? configuredRows())
                const stored = storedRaw === ORIGINAL_ROWS ? ORIGINAL_ROWS : clampRows(storedRaw)
                setState({ status: 'ready', rows: stored, revision: row.revision, ns: row.ns, error: null })
                setDraft(String(stored))
              } catch (error) {
                if (alive) setState({ status: 'error', rows: DEFAULT_ROWS, revision: undefined, ns: undefined, error: String(error?.message ?? error) })
              }
            }
            void load()
            return () => { alive = false }
          }, [])

          const save = async (next) => {
            if (saving || state.status !== 'ready' || next === state.rows) return
            setSaving(true)
            try {
              const remote = settingsRemote
              if (remote === null) return
              const response = await remote.mutate(state.ns, [{ op: 'set', path: ['rows'], value: next }], state.revision)
              if (!response.ok) {
                setState((current) => ({ ...current, error: response.error.message }))
                return
              }
              setState((current) => ({ ...current, rows: next, revision: response.value.revision, error: null }))
              setDraft(String(next))
              applyRows(next)
            } catch (error) {
              setState((current) => ({ ...current, error: String(error?.message ?? error) }))
            } finally {
              setSaving(false)
            }
          }

          /** Snap the typed or stepped value into the allowed set (-1, or 3–99), then save. */
          const commit = () => {
            const raw = Math.round(Number(draft))
            if (!Number.isFinite(raw)) {
              setDraft(String(state.rows))
              return
            }
            const next = raw <= ORIGINAL_ROWS ? ORIGINAL_ROWS
              : raw < MIN_ROWS ? MIN_ROWS
                : raw > MAX_ROWS ? MAX_ROWS
                  : raw
            setDraft(String(next))
            void save(next)
          }

          const draftDisabled = state.status !== 'ready' || saving
          const original = state.rows === ORIGINAL_ROWS
          const note = state.status === 'error' ? String(state.error)
            : state.status === 'missing' ? translate('missing')
              : original ? translate('original')
                : translate('hint')
          return h('div', { style: { display: 'flex', flexDirection: 'column', gap: '10px', padding: '18px 0', maxWidth: '560px' } },
            h('label', { htmlFor: 'dsh-workspaces-scroll-rows', style: { display: 'flex', alignItems: 'center', gap: '12px', font: 'inherit' } },
              h('span', null, translate('label')),
              h('input', {
                id: 'dsh-workspaces-scroll-rows',
                type: 'number',
                min: ORIGINAL_ROWS,
                max: MAX_ROWS,
                step: 1,
                value: draft,
                disabled: draftDisabled,
                onChange: (event) => { setDraft(event.target.value) },
                onBlur: commit,
                onKeyDown: (event) => {
                  if (event.key !== 'Enter') return
                  event.preventDefault()
                  commit()
                },
                style: {
                  width: '84px',
                  font: 'inherit',
                  padding: '4px 8px',
                  borderRadius: '8px',
                  color: 'inherit',
                  background: 'var(--dsw-specific-sidebar-fill, rgba(127,127,127,.12))',
                  border: '1px solid rgba(127,127,127,.35)',
                },
              }),
              original ? h('span', { style: { fontSize: '12px', opacity: 0.75 } }, translate('originalBadge')) : null),
            h('p', { style: { margin: 0, opacity: 0.72, fontSize: '12px', lineHeight: 1.5 } }, note),
          )
        }
        // Optional services: the windows work without them, so a missing settings
        // transport only costs the tab instead of the whole module.
        ctx.inject(['slots', 'locale', 'remote', 'remote.settings'], (settingsCtx) => {
          settingsCtx.effect(() => {
            const disposers = []
            for (const [locale, dict] of Object.entries(LOCALE)) {
              disposers.push(settingsCtx.locale.register(LOCALE_NS, locale, dict))
            }
            return () => { for (const dispose of disposers) dispose() }
          }, 'dsh-workspaces-scroll: settings copy')
          const t = settingsCtx.locale.bind(LOCALE_NS)
          translate = t
          settingsRemote = settingsCtx.remote.settings
          settingsCtx.slots.inject('settings.plugins.tab', () => settingsCtx.slots.register({
            name: 'settings.plugins.tab',
            id: 'workspaces-scroll',
            order: 40,
            label: () => t('tab'),
          }, RowCountTab))
        })
      },
    }
  },
})
