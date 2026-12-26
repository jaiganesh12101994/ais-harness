/** Declarative preset configuration and YAML validation. */
import type { EntryOptions, JsExpr } from '@deepseek-ai/cordis-plugin-loader'

/** Identity, display fields and child Cordis plugins of one preset. */
export interface PresetDefinition {
  readonly id: string
  readonly name?: string
  readonly description?: string
  readonly order?: number
  /**
   * Another preset whose rows come before this one's. A row with the id of one of them changes that row: its fields and
   * `config` keys win. The other preset must not extend a third one.
   */
  readonly extends?: string
  /** Keep the preset out of rosters. Sessions that record it still run; its plugins load when one of them needs it. */
  readonly hidden?: boolean
  readonly plugins: readonly (Omit<EntryOptions, 'id' | 'disabled'> & { id?: string; disabled?: EntryOptions['disabled'] | JsExpr })[]
}

/**
 * Combine the rows of an extended preset with the rows that change or follow them.
 * @param base - rows of the extended preset.
 * @param rows - rows of the extending preset.
 * @returns new top-level rows; neither input changes.
 */
export function extendedRows(base: PresetDefinition['plugins'], rows: PresetDefinition['plugins']): PresetDefinition['plugins'] {
  const changes = new Map(rows.flatMap(row => row.id === undefined ? [] : [[row.id, row] as const]))
  const inherited = new Set(base.map(row => row.id))
  return [
    ...base.map((row) => {
      const change = row.id === undefined ? undefined : changes.get(row.id)
      if (change === undefined) return row
      // A group's config is its list of rows, which a change replaces.
      if (Array.isArray(change.config) || Array.isArray(row.config)) return { ...row, ...change }
      return { ...row, ...change, config: { ...row.config as object, ...change.config as object } }
    }),
    ...rows.filter(row => row.id === undefined || !inherited.has(row.id)),
  ]
}

/** Validate a parsed Cordis entry list, including nested groups.
 * @param rows Parsed YAML value.
 * @param at Diagnostic prefix.
 * @returns The first invalid row, or undefined.
 */
export function entryListProblem(rows: unknown, at = ''): string | undefined {
  if (!Array.isArray(rows)) {
    return at === ''
      ? 'the composition must be a top-level list of plugin rows'
      : `group ${at} must hold a list of plugin rows`
  }
  for (const [index, row] of rows.entries()) {
    const label = at === '' ? `row ${String(index + 1)}` : `${at} row ${String(index + 1)}`
    if (typeof row !== 'object' || row === null || Array.isArray(row)) {
      return `${label} is not a plugin row (expected a map with a "name")`
    }
    const { name, group, config } = row as { name?: unknown; group?: unknown; config?: unknown }
    if (typeof name !== 'string' || name === '') {
      return `${label} names no plugin (a "name" string is required)`
    }
    if (group === true) {
      const nested = entryListProblem(config, label)
      if (nested !== undefined) return nested
    }
  }
  return undefined
}
