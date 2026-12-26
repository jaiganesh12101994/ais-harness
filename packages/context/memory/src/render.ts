/** The model-visible list of saved notes. */
import { Buffer } from 'node:buffer'
import { isAbsolute, relative, sep } from 'node:path'
import type { MemoryNote } from './types.ts'

const INTRO = 'Notes saved from earlier conversations with this user. This list replaces any earlier one. '
  + 'The notes are background and can be out of date: the user\'s messages and the project\'s files take precedence. '
  + 'Apply a relevant note without announcing it.'

/** Shown when a conversation that already holds notes has none left. */
export const NO_NOTES = frame('The user removed the saved notes or turned memory off. Do not use the notes listed earlier.')

function frame(body: string): string {
  return `<system-reminder>\n${body.replaceAll('</system-reminder>', '<\\/system-reminder>')}\n</system-reminder>`
}

/** Whether `folder` is `project` or lies inside it. */
function within(project: string, folder: string): boolean {
  const path = relative(project, folder)
  return path !== '..' && !path.startsWith(`..${sep}`) && !isAbsolute(path)
}

function section(title: string, notes: readonly MemoryNote[]): string[] {
  return notes.length === 0 ? [] : ['', title, ...notes.map(note => `- [${note.id}] ${note.text}`)]
}

function omittedLine(omitted: number): string[] {
  if (omitted === 0) return []
  return ['', `${omitted} older ${omitted === 1 ? 'note is' : 'notes are'} not shown.`]
}

function renderAll(notes: readonly MemoryNote[], omitted: number): string {
  return frame([
    INTRO,
    ...section('For every project:', notes.filter(note => note.project === undefined)),
    ...section('For this project:', notes.filter(note => note.project !== undefined)),
    ...omittedLine(omitted),
  ].join('\n'))
}

/**
 * Render the notes that apply in one folder, leaving out the least recently changed ones that do not fit.
 * @param notes - every saved note.
 * @param cwd - the conversation's folder; without one only notes for every project apply.
 * @param maxBytes - most UTF-8 bytes of the complete text.
 * @returns the text, or undefined when no note applies or fits.
 */
export function renderNotes(notes: readonly MemoryNote[], cwd: string | undefined, maxBytes: number): string | undefined {
  const applicable = notes.filter(note => note.project === undefined || (cwd !== undefined && within(note.project, cwd)))
  const newest = applicable.toSorted((a, b) => b.updatedAt - a.updatedAt)
  for (let count = newest.length; count > 0; count--) {
    const kept = new Set(newest.slice(0, count))
    const text = renderAll(applicable.filter(note => kept.has(note)), applicable.length - count)
    if (Buffer.byteLength(text, 'utf8') <= maxBytes) return text
  }
  return undefined
}
