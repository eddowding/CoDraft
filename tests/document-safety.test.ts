import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { inlineFormat } from '@/lib/inline-format'
import { reconcileElements } from '@/lib/reconcile-elements'

const html = (text: string) => renderToStaticMarkup(createElement('p', null, inlineFormat(text)))

describe('inline formatting', () => {
  it('keeps bold and italic', () => {
    expect(html('a **b** and *c* and **d *e***')).toContain('<strong>b</strong> and <em>c</em>')
    expect(html('2 * 3')).toBe('<p>2 * 3</p>')
    expect(html('***both***')).toBe('<p><strong><em>both</em></strong></p>')
    expect(html('*it **bold** it*')).toBe('<p><em>it </em><strong><em>bold</em></strong><em> it</em></p>')
  })
  it.each(['<img src=x onerror=alert(1)>', '**<script>alert(1)</script>**', '<iframe srcdoc="x">'])('shows %s as text', (text) => {
    expect(html(text)).not.toMatch(/<(img|script|iframe)/)
  })
})

describe('saving paragraphs', () => {
  const row = (id: string, content: string, order_index: number) => ({ id, content, type: 'paragraph', order_index })
  const line = (content: string, order_index: number) => ({ content, type: 'paragraph', order_index })
  const saved = [row('a', 'one', 0), row('b', 'two', 1), row('c', 'two', 2)]

  it('keeps unchanged paragraphs when one is added, moved or removed', () => {
    expect(reconcileElements(saved, [line('new', 0), line('one', 1), line('two', 2)])).toEqual({
      remove: ['c'],
      move: [row('a', 'one', 1), row('b', 'two', 2)],
      insert: [line('new', 0)],
    })
  })
  it('replaces only a paragraph whose wording changed', () => {
    expect(reconcileElements(saved, [line('one', 0), line('two!', 1), line('two', 2)])).toEqual({
      remove: ['c'], move: [row('b', 'two', 2)], insert: [line('two!', 1)],
    })
  })
  it('can keep removed paragraphs after the end, so pasting one back finds it', () => {
    const cut = reconcileElements(saved, [line('one', 0), line('new', 1)], true)
    expect(cut).toEqual({
      remove: [], move: [row('b', 'two', 2), row('c', 'two', 3)], insert: [line('new', 1)],
    })
  })
  it('does nothing when nothing changed', () => {
    expect(reconcileElements(saved, saved)).toEqual({ remove: [], move: [], insert: [] })
  })
})
