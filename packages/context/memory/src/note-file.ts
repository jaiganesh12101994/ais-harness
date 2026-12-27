/** The notes file: validated reads, and writes serialized across every AIS Harness process that shares the home. */
import { randomBytes } from 'node:crypto'
import { mkdir, readFile } from 'node:fs/promises'
import { dirname } from 'node:path'
import { withFileLock, writeFileAtomic } from '@deepseek-ai/dsh-atomic-write'
import { RemoteError } from '@deepseek-ai/dsh-typert-protocol'
import { z } from 'zod'
import type { MemoryNote, MemorySaveRequest } from './types.ts'

/** Longest note, in characters. */
export const MAX_NOTE_CHARS = 500
/** Most notes kept. */
export const MAX_NOTES = 200

const noteSchema = z.object({
  id: z.string().min(1),
  text: z.string().min(1),
  project: z.string().min(1).optional(),
  createdAt: z.number(),
  updatedAt: z.number(),
})

const fileSchema = z.object({ version: z.literal(1), notes: z.array(noteSchema) })

const REASONS = {
  'empty': 'The note is empty.',
  'too-long': `The note is longer than ${MAX_NOTE_CHARS} characters.`,
  'not-found': 'No saved note has this id.',
  'full': `${MAX_NOTES} notes are already saved. Remove one first.`,
} as const

function rejected(reason: keyof typeof REASONS): RemoteError {
  return new RemoteError('memories/rejected', REASONS[reason], { reason })
}

/** Join a note's lines, so a note cannot imitate the list that shows it to the model. */
function oneLine(text: string): string {
  const line = text.replace(/\s+/g, ' ').trim()
  if (line === '') throw rejected('empty')
  if (line.length > MAX_NOTE_CHARS) throw rejected('too-long')
  return line
}

/** Reads and changes one notes file. */
export class NoteFile {
  /** @param path - absolute file path; its folder is created by the first save. */
  constructor(private readonly path: string) {}

  /**
   * Read every note.
   * @returns notes in the order they were added; empty while no file exists.
   * @throws when the file cannot be read or is not a valid notes file.
   */
  async read(): Promise<MemoryNote[]> {
    let source: string
    try {
      source = await readFile(this.path, 'utf8')
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') return []
      throw error
    }
    try {
      return fileSchema.parse(JSON.parse(source)).notes as MemoryNote[]
    } catch (error) {
      throw /* plain-error: a damaged local file is reported as written */ new Error(`memory: ${this.path} is not a valid notes file; fix or move it`, { cause: error })
    }
  }

  /**
   * Add a note or replace one's text. Adding a text already saved for the same project returns the existing note.
   * @param request - the note.
   * @returns the stored note.
   * @throws {RemoteError} `memories/rejected` when the note cannot be stored.
   */
  async save(request: MemorySaveRequest): Promise<MemoryNote> {
    const text = oneLine(request.text)
    return this.change((notes) => {
      const now = Date.now()
      if (request.id !== undefined) {
        const index = notes.findIndex(note => note.id === request.id)
        const existing = notes[index]
        if (existing === undefined) throw rejected('not-found')
        const note = { ...existing, text, updatedAt: now }
        return { result: note, notes: notes.with(index, note) }
      }
      const same = notes.find(note => note.text === text && note.project === request.project)
      if (same !== undefined) return { result: same, notes }
      if (notes.length >= MAX_NOTES) throw rejected('full')
      const note: MemoryNote = {
        id: randomBytes(4).toString('hex'), text,
        ...request.project === undefined ? {} : { project: request.project },
        createdAt: now, updatedAt: now,
      }
      return { result: note, notes: [...notes, note] }
    })
  }

  /**
   * Remove one note.
   * @param id - the note's id.
   * @returns the removed note.
   * @throws {RemoteError} `memories/rejected` when no note has the id.
   */
  remove(id: string): Promise<MemoryNote> {
    return this.change((notes) => {
      const removed = notes.find(note => note.id === id)
      if (removed === undefined) throw rejected('not-found')
      return { result: removed, notes: notes.filter(note => note !== removed) }
    })
  }

  /** Apply one change to the current file under the writer lock; an unreadable file is never overwritten. */
  private async change<T>(operation: (notes: MemoryNote[]) => { result: T; notes: MemoryNote[] }): Promise<T> {
    await mkdir(dirname(this.path), { recursive: true, mode: 0o700 })
    return withFileLock(this.path, async () => {
      const before = await this.read()
      const { result, notes } = operation(before)
      if (notes !== before) {
        await writeFileAtomic(this.path, `${JSON.stringify({ version: 1, notes }, null, 2)}\n`, { mode: 0o600, dirMode: 0o700 })
      }
      return result
    })
  }
}
