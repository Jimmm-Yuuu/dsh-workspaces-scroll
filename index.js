/**
 * Host half of the dsh-workspaces-scroll bundle.
 *
 * The window height is the only setting: the count of Session rows a Workspace
 * window shows, or `-1` to hand the sidebar back its original short list. It is a
 * volatile Config field, so the Host settings document lists it and a changed value
 * never restarts the plugin, and it reaches the browser through the index injection
 * table, so the Client half reads it before the page mounts.
 */
import z from '@deepseek-ai/schemastery'

/** Rows shown when the setting is absent; the Client half falls back to the same value. */
export const DEFAULT_ROWS = 5
/** Lower bound of a window; below three rows the pinned header leaves almost no history. */
export const MIN_ROWS = 3
/** Upper bound of one window; larger values only add scrolling above the list. */
export const MAX_ROWS = 99
/** Special value that restores the shipped short list instead of a window. */
export const ORIGINAL_ROWS = -1
/** Name of the `globalThis` property the page picks the value up from. */
export const BOOT_KEY = '__DSH_WORKSPACES_SCROLL__'

/**
 * Session rows a window shows, or `-1` for the original sidebar. Volatile: the
 * settings tab edits it in place, and every later page load picks the new count up
 * from the Host.
 */
export const Config = z.object({
  rows: z.number().min(ORIGINAL_ROWS).max(MAX_ROWS).step(1).default(DEFAULT_ROWS)
    .description('Session rows a workspace window shows, or -1 for the original sidebar.')
    .volatile(),
})

/** Clamp a configured row count into the supported range, keeping `-1` as is. */
function rowCount(value) {
  if (value === ORIGINAL_ROWS) return ORIGINAL_ROWS
  const rows = typeof value === 'number' && Number.isFinite(value) ? Math.round(value) : DEFAULT_ROWS
  return Math.min(MAX_ROWS, Math.max(MIN_ROWS, rows))
}

/** Read the row count from a volatile Config field, tolerating a plain value. */
function readRows(config) {
  const field = config?.rows
  return rowCount(typeof field?.get === 'function' ? field.get() : field)
}

/**
 * Hand the configured row count to the page.
 * @param ctx - Host plugin context.
 * @param config - Validated row.
 */
export function apply(ctx, config) {
  ctx.on('webserver/index-inject', (table) => {
    table.push({ kind: 'global', name: BOOT_KEY, value: { rows: readRows(config) } })
  })
}
