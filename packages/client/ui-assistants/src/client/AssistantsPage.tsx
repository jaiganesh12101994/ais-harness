/** Page that lists the user's assistants, edits them, and starts chats with them. */
import { useCallback, useEffect, useMemo, useState } from 'react'
import type { ModelProviderGroup } from '@deepseek-ai/dsh-api-settings-controller/types'
import type { Assistant } from '@deepseek-ai/dsh-api-remotes/client'
import type { ObservableSnapshot } from '@deepseek-ai/dsh-client-store'
import type {} from '@deepseek-ai/dsh-client-ui-layout/client'
import type { ModelCatalogState } from '@deepseek-ai/dsh-client-ui-model-selection/client'
import { Button, IconPlusOutlineRegular } from '@deepseek-ai/dsh-client-ui-primitives/client'
import type { InjectFace, PropsLocale, PropsRuntime } from '@deepseek-ai/dsh-client-ui-slots/client'
import { AssistantEditor, type AssistantDraft, type ModelChoice } from './AssistantEditor.tsx'
import type { AssistantsState } from './assistants-controller.ts'
import css from './AssistantsPage.module.css'
import { TEMPLATES, type AssistantTemplate } from './templates.ts'

/** State and actions supplied by the plugin. */
export interface AssistantsPageInjected {
  hooks: {
    assistants: ObservableSnapshot<AssistantsState>
    catalog: ObservableSnapshot<ModelCatalogState>
  }
  groups(groups: readonly ModelProviderGroup[]): readonly ModelProviderGroup[]
  load(): Promise<void>
  save(request: AssistantDraft): Promise<boolean>
  remove(id: string): Promise<boolean>
  /** Open a new chat that uses the assistant. */
  startChat(id: string): void
}

/** Props of {@link AssistantsPage}. */
export type AssistantsPageProps = PropsRuntime<'main'> & PropsLocale<'assistants'> & InjectFace<AssistantsPageInjected>

type Translate = AssistantsPageProps['t']

const EMPTY: AssistantDraft = { name: '', description: '', instructions: '', mode: 'standard' }

/**
 * Render the page: the editor while an assistant is being written, otherwise the list and the templates.
 * @param props - assistants, model catalog, actions and copy.
 * @returns the page.
 */
export function AssistantsPage({ useAssistants, useCatalog, groups, load, save, remove, startChat, t }: AssistantsPageProps) {
  const { assistants, busy, failure } = useAssistants(state => state)
  const catalog = useCatalog(state => state.value)
  const [draft, setDraft] = useState<AssistantDraft | null>(null)
  useEffect(() => { void load() }, [load])
  const models = useMemo<readonly ModelChoice[]>(() => groups(catalog?.groups ?? []).flatMap(group =>
    group.models.map(model => ({ provider: group.id, model: model.id, name: model.name, group: group.name }))), [catalog, groups])
  const close = useCallback(() => { setDraft(null) }, [])
  const create = useCallback(() => { setDraft(EMPTY) }, [])
  const onSave = useCallback((next: AssistantDraft) => {
    void save(next).then((saved) => { if (saved) setDraft(null) })
  }, [save])
  const adopt = useCallback((template: AssistantTemplate) => {
    setDraft({
      name: t(`template.${template.id}.name`), description: t(`template.${template.id}.description`),
      instructions: template.instructions, mode: template.mode,
    })
  }, [t])
  const problem = failure === null ? null : <p className={css.error} role="alert">{t(`failed.${failure}`)}</p>
  if (draft !== null) {
    return <div className={css.page}>
      <AssistantEditor initial={draft} models={models} busy={busy} onSave={onSave} onCancel={close} t={t} />
      {problem}
    </div>
  }
  return <div className={css.page}>
    <header className={css.heading}>
      <div>
        <h1>{t('title')}</h1>
        <p className={css.hint}>{t('hint')}</p>
      </div>
      <Button variant="primary" icon={<IconPlusOutlineRegular size={13} />} onClick={create}>{t('create')}</Button>
    </header>
    {problem}
    {assistants?.length === 0 ? <p className={css.hint}>{t('empty')}</p> : null}
    {assistants === undefined || assistants.length === 0 ? null : <ul className={css.cards} aria-label={t('title')}>
      {assistants.map(assistant => <AssistantCard key={assistant.id} assistant={assistant} models={models} busy={busy}
        edit={setDraft} remove={remove} startChat={startChat} t={t} />)}
    </ul>}
    <section className={css.templates} aria-label={t('templates')}>
      <h2>{t('templates')}</h2>
      <p className={css.hint}>{t('templatesHint')}</p>
      <ul className={css.cards}>
        {TEMPLATES.map(template => <TemplateCard key={template.id} template={template} adopt={adopt} t={t} />)}
      </ul>
    </section>
  </div>
}

function AssistantCard({ assistant, models, busy, edit, remove, startChat, t }: {
  assistant: Assistant
  models: readonly ModelChoice[]
  busy: boolean
  edit: (draft: AssistantDraft) => void
  remove: AssistantsPageProps['remove']
  startChat: AssistantsPageProps['startChat']
  t: Translate
}) {
  const [confirming, setConfirming] = useState(false)
  const onStart = useCallback(() => { startChat(assistant.id) }, [assistant.id, startChat])
  const onEdit = useCallback(() => { edit(assistant) }, [assistant, edit])
  const onDelete = useCallback(() => { setConfirming(true) }, [])
  const onKeep = useCallback(() => { setConfirming(false) }, [])
  const onConfirm = useCallback(() => { void remove(assistant.id) }, [assistant.id, remove])
  const { model } = assistant
  const known = model === undefined ? undefined : models.find(choice => choice.provider === model.provider && choice.model === model.model)
  return <li className={css.card}>
    <h3>{assistant.name}</h3>
    {assistant.description === '' ? null : <p>{assistant.description}</p>}
    <p className={css.facts}>
      {[t(`mode.${assistant.mode}`), model === undefined ? t('modelDefault') : known?.name ?? model.model].join(' · ')}
    </p>
    {confirming ? <p className={css.hint}>{t('deleteHint')}</p> : null}
    <div className={css.actions}>
      {confirming
        ? <>
          <Button size="sm" variant="outline" disabled={busy} autoFocus onClick={onConfirm}>{t('delete')}</Button>
          <Button size="sm" variant="ghost" onClick={onKeep}>{t('cancel')}</Button>
        </>
        : <>
          <Button size="sm" variant="outline" aria-label={`${t('startChat')}: ${assistant.name}`} onClick={onStart}>{t('startChat')}</Button>
          <Button size="sm" variant="ghost" aria-label={`${t('edit')}: ${assistant.name}`} onClick={onEdit}>{t('edit')}</Button>
          <Button size="sm" variant="ghost" aria-label={`${t('delete')}: ${assistant.name}`} onClick={onDelete}>{t('delete')}</Button>
        </>}
    </div>
  </li>
}

function TemplateCard({ template, adopt, t }: { template: AssistantTemplate; adopt: (template: AssistantTemplate) => void; t: Translate }) {
  const name = t(`template.${template.id}.name`)
  const onUse = useCallback(() => { adopt(template) }, [adopt, template])
  return <li className={css.card}>
    <h3>{name}</h3>
    <p>{t(`template.${template.id}.description`)}</p>
    <p className={css.facts}>{t(`mode.${template.mode}`)}</p>
    <div className={css.actions}>
      <Button size="sm" variant="outline" aria-label={`${t('use')}: ${name}`} onClick={onUse}>{t('use')}</Button>
    </div>
  </li>
}
