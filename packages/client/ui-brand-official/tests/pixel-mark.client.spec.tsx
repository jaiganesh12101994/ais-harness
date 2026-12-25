// @vitest-environment jsdom
import { cleanup, fireEvent, render } from '@testing-library/react'
import { createPortal } from 'react-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { themeHooks } from '@deepseek-ai/dsh-client-test-runtime'
import { MARK_ARTWORK } from '../src/client/home-mark/artwork.ts'
import { PixelMark } from '../src/client/home-mark/PixelMark.tsx'
import { attachPixelMark } from '../src/client/home-mark/renderer.ts'

vi.mock('../src/client/home-mark/renderer.ts', () => ({ attachPixelMark: vi.fn() }))

const attach = vi.mocked(attachPixelMark)
const light = themeHooks()

function handle() {
  const mark = { play: vi.fn(), redraw: vi.fn(), dispose: vi.fn() }
  attach.mockReturnValueOnce(mark)
  return mark
}

afterEach(() => {
  vi.restoreAllMocks()
  cleanup()
  document.body.replaceChildren()
  attach.mockReset()
})

describe('pixel mark frame layer', () => {
  it('attaches the artwork to a canvas before its content and releases it on unmount', () => {
    const mark = handle()
    const view = render(<PixelMark {...light} hero><p>content</p></PixelMark>)
    const canvas = view.container.querySelector('canvas')
    expect(canvas?.getAttribute('aria-hidden')).toBe('true')
    expect(canvas?.nextElementSibling?.textContent).toBe('content')
    expect(attach).toHaveBeenCalledExactlyOnceWith(canvas, MARK_ARTWORK, expect.stringContaining('mark-atlas'))
    view.rerender(<PixelMark {...light} hero><p>updated</p></PixelMark>)
    expect(attach).toHaveBeenCalledOnce()
    view.unmount()
    expect(mark.dispose).toHaveBeenCalledOnce()
  })

  it('wraps its content without decoration outside the blank home', () => {
    const mark = handle()
    const view = render(<PixelMark {...light} hero><p>content</p></PixelMark>)
    view.rerender(<PixelMark {...light} hero={false}><p>content</p></PixelMark>)
    expect(view.container.querySelector('canvas')).toBeNull()
    expect(view.getByText('content')).toBeTruthy()
    expect(mark.dispose).toHaveBeenCalledOnce()
    fireEvent.click(view.getByText('content'))
    expect(mark.play).not.toHaveBeenCalled()
  })

  it('plays only for primary clicks on blank space inside its own frame', () => {
    const mark = handle()
    const overlay = document.createElement('div')
    document.body.append(overlay)
    const view = render(
      <PixelMark {...light} hero>
        <section data-testid="blank">
          <button type="button">control</button>
          <div data-composer-card=""><span>card</span></div>
          {createPortal(<span>overlay</span>, overlay)}
        </section>
      </PixelMark>,
    )
    fireEvent.click(view.getByText('control'))
    fireEvent.click(view.getByText('card'))
    fireEvent.click(view.getByText('overlay'))
    fireEvent.click(view.getByTestId('blank'), { button: 2 })
    expect(mark.play).not.toHaveBeenCalled()
    fireEvent.click(view.getByTestId('blank'))
    expect(mark.play).toHaveBeenCalledOnce()
  })

  it('does not play when the click ends a text selection made inside its frame', () => {
    const mark = handle()
    const outside = document.createElement('p')
    outside.textContent = 'elsewhere'
    document.body.append(outside)
    const view = render(<PixelMark {...light} hero><p data-testid="text">selectable headline</p></PixelMark>)
    const text = view.getByTestId('text')
    const selection = window.getSelection()!
    selection.selectAllChildren(text)
    fireEvent.click(text)
    expect(mark.play).not.toHaveBeenCalled()
    // A selection left elsewhere in the document does not block playback.
    selection.selectAllChildren(outside)
    fireEvent.click(text)
    expect(mark.play).toHaveBeenCalledOnce()
    selection.removeAllRanges()
    fireEvent.click(text)
    expect(mark.play).toHaveBeenCalledTimes(2)
  })

  it('plays when the document exposes no selection', () => {
    const mark = handle()
    vi.spyOn(window, 'getSelection').mockReturnValue(null)
    const view = render(<PixelMark {...light} hero><p data-testid="text">headline</p></PixelMark>)
    fireEvent.click(view.getByTestId('text'))
    expect(mark.play).toHaveBeenCalledOnce()
  })

  it('repaints the attached canvas only when the active theme changes', () => {
    const mark = handle()
    const view = render(<PixelMark {...light} hero={false}><p>content</p></PixelMark>)
    view.rerender(<PixelMark {...themeHooks({ colorScheme: 'dark' })} hero={false}><p>content</p></PixelMark>)
    view.rerender(<PixelMark {...themeHooks({ colorScheme: 'dark' })} hero><p>content</p></PixelMark>)
    const mounted = mark.redraw.mock.calls.length
    view.rerender(<PixelMark {...themeHooks({ colorScheme: 'dark' })} hero><p>updated</p></PixelMark>)
    expect(mark.redraw).toHaveBeenCalledTimes(mounted)
    view.rerender(<PixelMark {...light} hero><p>updated</p></PixelMark>)
    expect(mark.redraw).toHaveBeenCalledTimes(mounted + 1)
  })
})
