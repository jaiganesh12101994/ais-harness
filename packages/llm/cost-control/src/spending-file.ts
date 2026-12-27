/** The monthly totals file: validated reads, and additions serialized across every AIS Harness process that shares the home. */
import { mkdir, readFile } from 'node:fs/promises'
import { dirname } from 'node:path'
import { withFileLock, writeFileAtomic } from '@deepseek-ai/dsh-atomic-write'
import { z } from 'zod'
import type { MonthlySpending } from './types.ts'

/** Months kept in the file. */
const MAX_MONTHS = 24

const modelSchema = z.object({ provider: z.string(), model: z.string(), usd: z.number().nonnegative() })
const fileSchema = z.object({ version: z.literal(1), months: z.record(z.string(), z.array(modelSchema)) })

/** Cost of one model within a month. */
type ModelCost = z.infer<typeof modelSchema>

/**
 * Name the local calendar month of a time.
 * @param date - the time.
 * @returns the month as `YYYY-MM`.
 */
export const monthOf = (date: Date): string => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`

/** Reads and extends one totals file. */
export class SpendingFile {
  /** @param path - absolute file path; its folder is created by the first addition. */
  constructor(private readonly path: string) {}

  /**
   * Read one month.
   * @param month - the month as `YYYY-MM`.
   * @returns its total and the cost of each model, highest first.
   * @throws when the file cannot be read or is not a valid totals file.
   */
  async month(month: string): Promise<MonthlySpending> {
    const models = (await this.read())[month] ?? []
    return { month, usd: models.reduce((sum, model) => sum + model.usd, 0), models: models.toSorted((a, b) => b.usd - a.usd) }
  }

  /**
   * Add costs to one month.
   * @param month - the month as `YYYY-MM`.
   * @param costs - cost of each request.
   */
  async add(month: string, costs: readonly ModelCost[]): Promise<void> {
    await mkdir(dirname(this.path), { recursive: true, mode: 0o700 })
    await withFileLock(this.path, async () => {
      const months = await this.read()
      const models = (months[month] ?? []).map(model => ({ ...model }))
      for (const cost of costs) {
        const known = models.find(model => model.provider === cost.provider && model.model === cost.model)
        if (known === undefined) models.push({ ...cost })
        else known.usd += cost.usd
      }
      const kept = Object.fromEntries(Object.entries({ ...months, [month]: models })
        .toSorted(([a], [b]) => a.localeCompare(b)).slice(-MAX_MONTHS))
      await writeFileAtomic(this.path, `${JSON.stringify({ version: 1, months: kept }, null, 2)}\n`, { mode: 0o600, dirMode: 0o700 })
    })
  }

  private async read(): Promise<Record<string, ModelCost[]>> {
    let source: string
    try {
      source = await readFile(this.path, 'utf8')
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') return {}
      throw error
    }
    try {
      return fileSchema.parse(JSON.parse(source)).months
    } catch (error) {
      throw /* plain-error: a damaged local file is reported as written */ new Error(`cost-control: ${this.path} is not a valid totals file; fix or move it`, { cause: error })
    }
  }
}
