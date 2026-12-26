/** The Memory settings page: the on/off switch, a field to add a note, and every saved note. */
import { useCallback, useEffect, useState } from 'react'
import type { ChangeEvent, FormEvent } from 'react'
import type { MemoryNote } from '@deepseek-ai/dsh-api-remotes/client'
import type { ObservableSnapshot } from '@deepseek-ai/dsh-client-store'
import {
  Button, IconEditOutlineRegular, IconTrashOutlineRegular, InlineEditor, Input, Switch,
} from '@deepseek-ai/dsh-client-ui-primitives/client'
import type { ConfigFormSnapshot } from '@deepseek-ai/dsh-client-ui-settings/client'
import type { InjectFace, PropsLocale, PropsRuntime } from '@deepseek-ai/dsh-client-ui-slots/client'
import type { MemoryState } from './memory-controller.ts'
import css from './MemorySection.module.css'

/** Longest note the Host stores. */
const MAX_NOTE_CHARS = 500

/** Host settings the page edits. */
export interface MemorySettings {
  enabled: boolean
}

/** State and actions supplied by the plugin. */
export interface MemorySectionInjected {
  hooks: {
    memory: ObservableSnapshot<MemoryState>
    settings: ObservableSnapshot<ConfigFormSnapshot<MemorySettings>>
  }
  load(): Promise<void>
  save(text: string, id?: string): Promise<boolean>
  remove(id: string): Promise<boolean>
  setEnabled(enabled: boolean): Promise<unknown>
}

/** Props of {@link MemorySection}. */
export type MemorySectionProps =
  PropsRuntime<'settings.section'> & PropsLocale<'settings.memory'> & InjectFace<MemorySectionInjected>

/** Notes grouped by folder; notes for every project come first. */
function groups(notes: readonly MemoryNote[]): [string | undefined, MemoryNote[]][] {
  const byProject = new Map<string | undefined, MemoryNote[]>([[undefined, []]])
  for (const note of notes) {
    const group = byProject.get(note.project)
    if (group === undefined) byProject.set(note.project, [note])
    else group.push(note)
  }
  return [...byProject].filter(([, group]) => group.length > 0)
}

/**
 * Render the page.
 * @param props - page state, actions and copy.
 * @returns the settings section.
 */
export function MemorySection({ useMemory, useSettings, load, save, remove, setEnabled, t }: MemorySectionProps) {
  const { notes, busy, failure } = useMemory(state => state)
  const settings = useSettings(state => state)
  const [draft, setDraft] = useState('')
  useEffect(() => { void load() }, [load])
  const onToggle = useCallback((enabled: boolean) => { void setEnabled(enabled) }, [setEnabled])
  const onDraft = useCallback((event: ChangeEvent<HTMLInputElement>) => { setDraft(event.target.value) }, [])
  const onAdd = useCallback((event: FormEvent) => {
    event.preventDefault()
    void save(draft).then((saved) => { if (saved) setDraft('') })
  }, [draft, save])
  return <section className={css.section}>
    <div>
      <h2 className={css.title}>{t('nav')}</h2>
      <p className={css.intro}>{t('intro')}</p>
    </div>
    <div className={css.toggle}>
      <div>
        <div>{t('enabled')}</div>
        <div className={css.hint}>{t('enabledHint')}</div>
      </div>
      <Switch checked={settings.value?.enabled === true} label={t('enabled')}
        disabled={settings.status !== 'ready' || !settings.writable} onChange={onToggle} />
    </div>
    <form className={css.add} onSubmit={onAdd}>
      <Input className={css.addInput as string} aria-label={t('add')} placeholder={t('addPlaceholder')} maxLength={MAX_NOTE_CHARS}
        value={draft} onChange={onDraft} />
      <Button type="submit" variant="outline" disabled={busy || draft.trim() === ''}>{t('add')}</Button>
    </form>
    {failure === null ? null : <p className={css.error} role="alert">{t(`failed.${failure}`)}</p>}
    {notes?.length === 0 ? <p className={css.empty}>{t('empty')}</p> : null}
    {groups(notes ?? []).map(([project, group]) => <section key={project ?? ''} className={css.group}
      aria-label={project ?? t('everywhere')}>
      <h3 className={css.groupHead}>{project ?? t('everywhere')}</h3>
      <ul className={css.notes}>
        {group.map(note => <NoteRow key={note.id} note={note} busy={busy} save={save} remove={remove} t={t} />)}
      </ul>
    </section>)}
  </section>
}

/** One note with its edit and delete actions. */
function NoteRow({ note, busy, save, remove, t }: Pick<MemorySectionProps, 'save' | 'remove' | 't'> & {
  note: MemoryNote
  busy: boolean
}) {
  const [draft, setDraft] = useState<string | null>(null)
  const [confirming, setConfirming] = useState(false)
  const stop = useCallback(() => { setDraft(null); setConfirming(false) }, [])
  const onEdit = useCallback(() => { setDraft(note.text) }, [note.text])
  const onDelete = useCallback(() => { setConfirming(true) }, [])
  const onConfirm = useCallback(() => { void remove(note.id) }, [note.id, remove])
  const onSave = useCallback(() => {
    if (draft === null || draft.trim() === '') return
    if (draft.trim() === note.text) setDraft(null)
    else void save(draft, note.id).then((saved) => { if (saved) setDraft(null) })
  }, [draft, note, save])
  if (draft !== null) {
    return <li className={css.note}>
      <InlineEditor className={css.editor as string} value={draft} label={t('edit')} onChange={setDraft}
        onSave={onSave} onCancel={stop} />
      <Button size="sm" variant="outline" disabled={busy || draft.trim() === '' || draft.length > MAX_NOTE_CHARS}
        onClick={onSave}>{t('save')}</Button>
      <Button size="sm" variant="ghost" onClick={stop}>{t('cancel')}</Button>
    </li>
  }
  return <li className={css.note}>
    <span className={css.text}>{note.text}</span>
    {confirming
      ? <>
        <Button size="sm" variant="outline" disabled={busy} autoFocus onClick={onConfirm}>{t('delete')}</Button>
        <Button size="sm" variant="ghost" onClick={stop}>{t('cancel')}</Button>
      </>
      : <>
        <Button size="sm" variant="ghost" icon={<IconEditOutlineRegular />} aria-label={`${t('edit')}: ${note.text}`} title={t('edit')}
          onClick={onEdit} />
        <Button size="sm" variant="ghost" icon={<IconTrashOutlineRegular />} aria-label={`${t('delete')}: ${note.text}`} title={t('delete')}
          onClick={onDelete} />
      </>}
  </li>
}
