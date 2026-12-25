/** Home frame layer: a decorative canvas below the Conversation content, played by clicks on blank home space. */
import { useCallback, useEffect, useRef, type MouseEvent, type ReactNode } from 'react'
import type { GlobalStandardProps } from '@deepseek-ai/dsh-client-ui-slots/client'
import type { HeroFrameOwnerProps } from '@deepseek-ai/dsh-client-ui-conversation/client'
// Type-only: the `useTheme` standard prop merge.
import type {} from '@deepseek-ai/dsh-client-ui-theme/client'
import atlasUrl from '../assets/mark-atlas.webp'
import { MARK_ARTWORK } from './artwork.ts'
import { attachPixelMark, type PixelMarkHandle } from './renderer.ts'
import css from './PixelMark.module.css'

/** Interactive descendants whose clicks belong to the control, not to blank home space. */
const CONTROLS = 'button, a, input, textarea, select, label, [contenteditable], [role="button"], [role="dialog"], [role="menu"], [role="listbox"], [data-composer-card]'

/** Frame owner state, the theme standard prop, and the wrapped content. */
export type PixelMarkProps = HeroFrameOwnerProps & Pick<GlobalStandardProps, 'useTheme'> & { children: ReactNode }

/**
 * Classify a click that bubbled to the frame. React bubbles portaled overlays through their React parent, so a
 * target outside the frame's DOM subtree is excluded. A click that ends a text selection made inside the frame is
 * not a blank click; a selection elsewhere in the document does not block playback.
 * @param event - the click observed on the frame.
 * @returns whether the click is a primary click on blank home space.
 */
function isBlankClick(event: MouseEvent<HTMLDivElement>): boolean {
  // React reports element targets; text-node targets resolve to their parent element.
  const target = event.target as Element
  const frame = event.currentTarget
  const selection = window.getSelection()
  return event.button === 0
    && frame.contains(target)
    && target.closest(CONTROLS) === null
    && !(selection !== null && !selection.isCollapsed && frame.contains(selection.anchorNode))
}

/**
 * Wrap the Conversation scroll body; while the home is shown, paint the mark canvas below the Conversation content.
 * The canvas takes its ink from its computed color, so a theme switch or token override change repaints it.
 * @param props - the home state, the theme hook, and the wrapped scroll body.
 * @returns a layout-neutral frame around the children.
 */
export function PixelMark({ hero, useTheme, children }: PixelMarkProps) {
  const mark = useRef<PixelMarkHandle | undefined>(undefined)
  // A new `active` object marks a theme switch or a token override layer change.
  const palette = useTheme(theme => theme.active)
  const canvasRef = useCallback((canvas: HTMLCanvasElement | null) => {
    mark.current?.dispose()
    mark.current = canvas === null ? undefined : attachPixelMark(canvas, MARK_ARTWORK, atlasUrl)
  }, [])
  useEffect(() => { mark.current?.redraw() }, [palette])
  const onClick = (event: MouseEvent<HTMLDivElement>): void => {
    if (mark.current !== undefined && isBlankClick(event)) mark.current.play()
  }
  return (
    <div className={css.layer} onClick={onClick}>
      {hero && <canvas ref={canvasRef} className={css.canvas} data-home-mark="" aria-hidden="true" />}
      {children}
    </div>
  )
}
