/** Form that writes one assistant. */
import { useCallback, useId, useState, type ChangeEvent, type FormEvent } from 'react'
import type { AssistantSaveRequest } from '@deepseek-ai/dsh-api-remotes/client'
import { Button, IconChevronDownOutlineRegular, Input, Menu, type MenuEntry } from '@deepseek-ai/dsh-client-ui-primitives/client'
import type { PropsLocale } from '@deepseek-ai/dsh-client-ui-slots/client'
import css from './AssistantsPage.module.css'

/** Longest texts the Host stores, in characters. */
const MAX_NAME_CHARS = 60
const MAX_DESCRIPTION_CHARS = 200
const MAX_INSTRUCTIONS_CHARS = 20_000

const MODES = ['standard', 'chat'] as const
const DEFAULT_MODEL = 'default'

/** Content being written; an `id` means an existing assistant. */
export type AssistantDraft = AssistantSaveRequest

/** One model the assistant can use. */
export interface ModelChoice {
  readonly provider: string
  readonly model: string
  readonly name: string
  /** Provider name shown above its models. */
  readonly group: string
}

const keyOf = ({ provider, model }: Pick<ModelChoice, 'provider' | 'model'>): string => JSON.stringify([provider, model])

/**
 * Render the form.
 * @param props.initial - content to start from.
 * @param props.models - models of the connected providers.
 * @param props.busy - whether a change is being sent.
 * @param props.onSave - called with the finished content.
 * @param props.onCancel - called when the user leaves without saving.
 * @param props.t - page copy.
 * @returns the form.
 */
export function AssistantEditor({ initial, models, busy, onSave, onCancel, t }: PropsLocale<'assistants'> & {
  initial: AssistantDraft
  models: readonly ModelChoice[]
  busy: boolean
  onSave: (draft: AssistantDraft) => void
  onCancel: () => void
}) {
  const id = useId()
  const [name, setName] = useState(initial.name)
  const [description, setDescription] = useState(initial.description)
  const [instructions, setInstructions] = useState(initial.instructions)
  const [mode, setMode] = useState(initial.mode)
  const [model, setModel] = useState(initial.model)
  const [picking, setPicking] = useState(false)
  const items: MenuEntry[] = [{ id: DEFAULT_MODEL, label: t('modelDefault') }]
  let group: string | undefined
  for (const choice of models) {
    if (choice.group !== group) items.push({ type: 'label', id: `provider:${choice.provider}`, text: choice.group })
    group = choice.group
    items.push({ id: keyOf(choice), label: choice.name })
  }
  const selectedId = model === undefined ? DEFAULT_MODEL : keyOf(model)
  const selected = items.find(item => item.id === selectedId)
  const modelLabel = selected !== undefined && 'label' in selected ? selected.label : `${model?.model ?? ''} · ${t('modelUnavailable')}`
  const ready = name.trim() !== '' && instructions.trim() !== '' && !busy
  const onName = useCallback((event: ChangeEvent<HTMLInputElement>) => { setName(event.target.value) }, [])
  const onDescription = useCallback((event: ChangeEvent<HTMLInputElement>) => { setDescription(event.target.value) }, [])
  const onInstructions = useCallback((event: ChangeEvent<HTMLTextAreaElement>) => { setInstructions(event.target.value) }, [])
  const onMode = useCallback((event: ChangeEvent<HTMLInputElement>) => { setMode(event.target.value === 'chat' ? 'chat' : 'standard') }, [])
  const togglePicker = useCallback(() => { setPicking(open => !open) }, [])
  const closePicker = useCallback(() => { setPicking(false) }, [])
  const onModel = useCallback((key: string) => {
    setPicking(false)
    const choice = models.find(entry => keyOf(entry) === key)
    if (choice !== undefined) setModel({ provider: choice.provider, model: choice.model })
    else if (key === DEFAULT_MODEL) setModel(undefined)
  }, [models])
  const onSubmit = useCallback((event: FormEvent) => {
    event.preventDefault()
    if (!ready) return
    onSave({
      ...initial.id === undefined ? {} : { id: initial.id },
      name, description, instructions, mode,
      ...model === undefined ? {} : { model },
    })
  }, [description, initial.id, instructions, mode, model, name, onSave, ready])
  return <form className={css.form} onSubmit={onSubmit}>
    <h1>{t(initial.id === undefined ? 'create' : 'editTitle')}</h1>
    <label className={css.label} htmlFor={`${id}-name`}>{t('name')}</label>
    <Input id={`${id}-name`} value={name} maxLength={MAX_NAME_CHARS} placeholder={t('namePlaceholder')} autoFocus onChange={onName} />
    <label className={css.label} htmlFor={`${id}-description`}>{t('description')}</label>
    <Input id={`${id}-description`} value={description} maxLength={MAX_DESCRIPTION_CHARS} placeholder={t('descriptionPlaceholder')}
      onChange={onDescription} />
    <label className={css.label} htmlFor={`${id}-instructions`}>{t('instructions')}</label>
    <textarea id={`${id}-instructions`} className={css.instructions} rows={9} maxLength={MAX_INSTRUCTIONS_CHARS}
      placeholder={t('instructionsPlaceholder')} value={instructions} onChange={onInstructions} />
    <fieldset className={css.modes}>
      <legend className={css.label}>{t('tools')}</legend>
      {MODES.map(value => <label key={value} className={css.mode}>
        <input type="radio" name={`${id}-mode`} value={value} checked={mode === value} onChange={onMode} />
        <span>{t(`mode.${value}`)}<span className={css.hint}>{t(`modeHint.${value}`)}</span></span>
      </label>)}
    </fieldset>
    <span className={css.label} id={`${id}-model`}>{t('model')}</span>
    <div>
      <Menu open={picking} onClose={closePicker} items={items} selectedId={selectedId} portal autoFocus maxVisibleRows={12}
        onSelect={onModel}
        anchor={<Button type="button" variant="outline" aria-labelledby={`${id}-model ${id}-model-value`} aria-haspopup="menu"
          aria-expanded={picking} onClick={togglePicker}>
          <span id={`${id}-model-value`}>{modelLabel}</span>
          <IconChevronDownOutlineRegular size={13} />
        </Button>} />
    </div>
    <div className={css.actions}>
      <Button type="submit" variant="primary" disabled={!ready}>{t('save')}</Button>
      <Button type="button" variant="ghost" onClick={onCancel}>{t('cancel')}</Button>
    </div>
  </form>
}
