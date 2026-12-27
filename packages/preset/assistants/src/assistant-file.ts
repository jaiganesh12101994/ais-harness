/** The assistants file: validated reads, and writes serialized across every AIS Harness process that shares the home. */
import { randomBytes } from 'node:crypto'
import { mkdir, readFile } from 'node:fs/promises'
import { dirname } from 'node:path'
import { withFileLock, writeFileAtomic } from '@deepseek-ai/dsh-atomic-write'
import { RemoteError } from '@deepseek-ai/dsh-typert-protocol'
import { z } from 'zod'
import type { Assistant, AssistantSaveRequest } from './types.ts'

/** Longest name, in characters. */
export const MAX_NAME_CHARS = 60
/** Longest description, in characters. */
export const MAX_DESCRIPTION_CHARS = 200
/** Longest instructions, in characters. */
export const MAX_INSTRUCTIONS_CHARS = 20_000

const assistantSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  description: z.string(),
  instructions: z.string().min(1),
  mode: z.enum(['standard', 'chat']),
  model: z.object({ provider: z.string().min(1), model: z.string().min(1) }).exactOptional(),
  deleted: z.literal(true).exactOptional(),
})

const fileSchema = z.object({ version: z.literal(1), assistants: z.array(assistantSchema) })

/** A stored assistant; a deleted one stays for the chats that use it. */
export interface StoredAssistant extends Assistant {
  readonly deleted?: true
}

const REASONS = {
  'empty': 'An assistant needs a name and instructions.',
  'too-long': `A name has at most ${MAX_NAME_CHARS} characters, a description ${MAX_DESCRIPTION_CHARS}, and instructions ${MAX_INSTRUCTIONS_CHARS}.`,
  'not-found': 'No assistant has this id.',
  'full': 'No more assistants can be added. Delete one first.',
} as const

function rejected(reason: keyof typeof REASONS): RemoteError {
  return new RemoteError('assistants/rejected', REASONS[reason], { reason })
}

/** Reads and changes one assistants file. */
export class AssistantFile {
  /**
   * @param path - absolute file path; its folder is created by the first save.
   * @param limit - most assistants kept, not counting deleted ones.
   */
  constructor(private readonly path: string, private readonly limit: number) {}

  /**
   * Read every assistant, including deleted ones.
   * @returns assistants in the order they were added; empty while no file exists.
   * @throws when the file cannot be read or is not a valid assistants file.
   */
  async read(): Promise<StoredAssistant[]> {
    let source: string
    try {
      source = await readFile(this.path, 'utf8')
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') return []
      throw error
    }
    try {
      return fileSchema.parse(JSON.parse(source)).assistants
    } catch (error) {
      throw /* plain-error: a damaged local file is reported at startup and on the page as written */ new Error(`assistants: ${this.path} is not a valid assistants file; fix or move it`, { cause: error })
    }
  }

  /**
   * Add an assistant or replace one's content.
   * @param request - the assistant; its name and description are stored on one line.
   * @returns the stored assistant.
   * @throws {RemoteError} `assistants/rejected` when it cannot be stored.
   */
  async save(request: AssistantSaveRequest): Promise<StoredAssistant> {
    const name = request.name.replace(/\s+/g, ' ').trim()
    const description = request.description.replace(/\s+/g, ' ').trim()
    const instructions = request.instructions.trim()
    if (name === '' || instructions === '') throw rejected('empty')
    if (name.length > MAX_NAME_CHARS || description.length > MAX_DESCRIPTION_CHARS || instructions.length > MAX_INSTRUCTIONS_CHARS) {
      throw rejected('too-long')
    }
    const content = {
      name, description, instructions, mode: request.mode,
      ...request.model === undefined ? {} : { model: { provider: request.model.provider, model: request.model.model } },
    }
    return this.change((assistants) => {
      if (request.id === undefined) {
        if (assistants.filter(assistant => assistant.deleted !== true).length >= this.limit) throw rejected('full')
        const added = { id: `assistant-${randomBytes(6).toString('hex')}`, ...content }
        return { result: added, assistants: [...assistants, added] }
      }
      const index = this.find(assistants, request.id)
      const saved = { id: request.id, ...content }
      return { result: saved, assistants: assistants.with(index, saved) }
    })
  }

  /**
   * Mark one assistant as deleted.
   * @param id - the assistant's id.
   * @returns the deleted assistant.
   * @throws {RemoteError} `assistants/rejected` when no assistant has the id.
   */
  remove(id: string): Promise<StoredAssistant> {
    return this.change((assistants) => {
      const index = this.find(assistants, id)
      const removed = { ...assistants[index] as StoredAssistant, deleted: true as const }
      return { result: removed, assistants: assistants.with(index, removed) }
    })
  }

  private find(assistants: readonly StoredAssistant[], id: string): number {
    const index = assistants.findIndex(assistant => assistant.id === id && assistant.deleted !== true)
    if (index < 0) throw rejected('not-found')
    return index
  }

  /** Apply one change to the current file under the writer lock; an unreadable file is never overwritten. */
  private async change(
    operation: (assistants: StoredAssistant[]) => { result: StoredAssistant; assistants: StoredAssistant[] },
  ): Promise<StoredAssistant> {
    await mkdir(dirname(this.path), { recursive: true, mode: 0o700 })
    return withFileLock(this.path, async () => {
      const { result, assistants } = operation(await this.read())
      await writeFileAtomic(this.path, `${JSON.stringify({ version: 1, assistants }, null, 2)}\n`, { mode: 0o600, dirMode: 0o700 })
      return result
    })
  }
}
