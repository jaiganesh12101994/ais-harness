/** Page that asks several models one question and shows the answers side by side. */
import { useCallback, useId, useMemo, useState, type ChangeEvent, type KeyboardEvent } from 'react'
import type { ModelProviderGroup } from '@deepseek-ai/dsh-api-settings-controller/types'
import type { ObservableSnapshot } from '@deepseek-ai/dsh-client-store'
import type {} from '@deepseek-ai/dsh-client-ui-layout/client'
import type { ModelCatalogState } from '@deepseek-ai/dsh-client-ui-model-selection/client'
import {
  Button, IconCloseOutlineRegular, IconPlusOutlineRegular, MarkdownText, Menu, type MarkdownLabels, type MenuEntry,
} from '@deepseek-ai/dsh-client-ui-primitives/client'
import type { InjectFace, PropsLocale, PropsRuntime } from '@deepseek-ai/dsh-client-ui-slots/client'
import css from './ComparisonPage.module.css'
import { MAX_MODELS, type ComparedAnswer, type ComparedModel, type ComparisonState } from './comparison-controller.ts'

/** State and actions supplied by the plugin. */
export interface ComparisonPageInjected {
  hooks: {
    comparison: ObservableSnapshot<ComparisonState>
    catalog: ObservableSnapshot<ModelCatalogState>
  }
  groups(groups: readonly ModelProviderGroup[]): readonly ModelProviderGroup[]
  setQuestion(question: string): void
  toggle(model: ComparedModel): void
  ask(): void
  stop(): void
  /** Open a new chat on the model, with the question as its draft. */
  startChat(model: ComparedModel, question: string): void
}

/** Props of {@link ComparisonPage}. */
export type ComparisonPageProps = PropsRuntime<'main'> & PropsLocale<'modelComparison'> & InjectFace<ComparisonPageInjected>

type Translate = ComparisonPageProps['t']

const keyOf = ({ provider, model }: Pick<ComparedModel, 'provider' | 'model'>): string => JSON.stringify([provider, model])
const running = ({ status }: ComparedAnswer): boolean => status === 'waiting' || status === 'thinking' || status === 'writing'

/**
 * Render the page.
 * @param props - comparison state, model catalog, actions and copy.
 * @returns the page.
 */
export function ComparisonPage({
  useComparison, useCatalog, groups, setQuestion, toggle, ask, stop, startChat, t,
}: ComparisonPageProps) {
  const { question, models, asked, answers } = useComparison(state => state)
  const catalog = useCatalog(state => state.value)
  const [picking, setPicking] = useState(false)
  const questionId = useId()
  const { items, byKey } = useMemo(() => {
    const items: MenuEntry[] = []
    const byKey = new Map<string, ComparedModel>()
    for (const group of groups(catalog?.groups ?? [])) {
      if (group.models.length === 0) continue
      items.push({ type: 'label', id: `provider:${group.id}`, text: group.name })
      for (const { id, name } of group.models) {
        const model = { provider: group.id, model: id, name }
        byKey.set(keyOf(model), model)
        items.push({ id: keyOf(model), label: name })
      }
    }
    return { items, byKey }
  }, [catalog, groups])
  const labels = useMemo<MarkdownLabels>(() => ({
    code: {
      copyLabel: t('copy'), copiedLabel: t('copied'),
      toolbarLabels: { codeLabel: t('code'), wrapLabel: t('wrap'), unwrapLabel: t('unwrap') },
    },
    footnotes: t('footnotes'),
  }), [t])
  const busy = answers.some(running)
  const ready = question.trim() !== '' && models.length >= 2 && !busy
  const onQuestion = useCallback((event: ChangeEvent<HTMLTextAreaElement>) => { setQuestion(event.target.value) }, [setQuestion])
  const onKeyDown = useCallback((event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key !== 'Enter' || !(event.ctrlKey || event.metaKey) || event.nativeEvent.isComposing) return
    event.preventDefault()
    if (ready) ask()
  }, [ask, ready])
  const togglePicker = useCallback(() => { setPicking(open => !open) }, [])
  const closePicker = useCallback(() => { setPicking(false) }, [])
  const pick = useCallback((key: string) => {
    setPicking(false)
    const model = byKey.get(key)
    if (model !== undefined) toggle(model)
  }, [byKey, toggle])
  return <div className={css.page}>
    <header className={css.heading}>
      <h1>{t('title')}</h1>
      <p className={css.hint}>{t('hint')}</p>
    </header>
    <label className={css.label} htmlFor={questionId}>{t('question')}</label>
    <textarea id={questionId} className={css.question} rows={4} maxLength={100_000} placeholder={t('placeholder')}
      value={question} onChange={onQuestion} onKeyDown={onKeyDown} />
    <div className={css.controls}>
      <ul className={css.chosen} aria-label={t('models')}>
        {models.map(model => <ChosenModel key={keyOf(model)} model={model} toggle={toggle} t={t} />)}
      </ul>
      {models.length >= MAX_MODELS ? null : <Menu open={picking} onClose={closePicker} items={items} portal autoFocus
        selectedIds={models.map(keyOf)} onSelect={pick} maxVisibleRows={12}
        anchor={<Button size="sm" variant="outline" icon={<IconPlusOutlineRegular size={13} />} disabled={items.length === 0}
          aria-haspopup="menu" aria-expanded={picking} onClick={togglePicker}>{t('addModel')}</Button>} />}
      <span className={css.spacer} />
      {busy ? <Button variant="outline" onClick={stop}>{t('stop')}</Button>
        : <Button variant="primary" disabled={!ready} onClick={ask}>{t('compare')}</Button>}
    </div>
    {items.length === 0 && catalog !== null ? <p className={css.hint}>{t('noModels')}</p> : null}
    {models.length < 2 && items.length > 0 ? <p className={css.hint}>{t('chooseTwo')}</p> : null}
    {answers.length === 0 ? null : <div className={css.answers} aria-label={t('answers')} role="group">
      {answers.map(answer => <Answer key={keyOf(answer)} answer={answer} question={asked} labels={labels} startChat={startChat} t={t} />)}
    </div>}
  </div>
}

function ChosenModel({ model, toggle, t }: { model: ComparedModel; toggle: ComparisonPageProps['toggle']; t: Translate }) {
  const remove = useCallback(() => { toggle(model) }, [model, toggle])
  return <li className={css.chip}>
    <span title={`${model.provider}/${model.model}`}>{model.name}</span>
    <button type="button" aria-label={t('removeModel', { name: model.name })} onClick={remove}><IconCloseOutlineRegular size={12} /></button>
  </li>
}

function Answer({ answer, question, labels, startChat, t }: {
  answer: ComparedAnswer
  question: string
  labels: MarkdownLabels
  startChat: ComparisonPageProps['startChat']
  t: Translate
}) {
  const titleId = useId()
  const [copied, setCopied] = useState(false)
  const copy = useCallback(() => {
    void navigator.clipboard.writeText(answer.text).then(() => { setCopied(true) }, () => { setCopied(false) })
  }, [answer.text])
  const chat = useCallback(() => { startChat(answer, question) }, [answer, question, startChat])
  const busy = running(answer)
  const facts: string[] = []
  if (answer.durationMs !== undefined) facts.push(t('seconds', { seconds: (answer.durationMs / 1000).toFixed(1) }))
  if (answer.outputTokens !== undefined) facts.push(t('tokens', { tokens: String(answer.outputTokens) }))
  if (answer.usd !== undefined) facts.push(answer.usd > 0 && answer.usd < 0.0001 ? '<$0.0001' : `$${answer.usd.toFixed(4)}`)
  const copyLabel = copied ? t('copied') : t('copy')
  return <section className={css.answer} aria-labelledby={titleId} aria-busy={busy}>
    <h2 id={titleId} title={`${answer.provider}/${answer.model}`}>{answer.name}</h2>
    <p className={css.facts}>{answer.status === 'done' ? facts.join(' · ') : t(`status.${answer.status}`)}</p>
    <div className={css.body}>
      {answer.text === '' ? null : <MarkdownText text={answer.text} streaming={busy} labels={labels} />}
      {answer.status === 'done' && answer.text === '' ? <p className={css.hint}>{t('empty')}</p> : null}
      {answer.truncated === true ? <p className={css.hint}>{t('truncated')}</p> : null}
      {answer.status === 'failed' ? <p className={css.error} role="alert">{answer.error ?? t('connectionFailed')}</p> : null}
    </div>
    {busy ? null : <div className={css.actions}>
      <Button size="sm" variant="outline" disabled={answer.text === ''} onClick={copy}>{copyLabel}</Button>
      <Button size="sm" variant="outline" onClick={chat}>{t('startChat')}</Button>
    </div>}
  </section>
}
