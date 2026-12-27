type Existing = { id: string; content: string; type: string; order_index: number }
type Wanted = { content: string; type: string; order_index: number }

/**
 * Matches a document's new paragraphs to its saved ones, so unchanged
 * paragraphs keep their id and with it their votes and comments. Deleting a
 * paragraph's row deletes both. With keepRemoved, removed paragraphs are moved
 * after the end instead of deleted.
 */
export function reconcileElements<W extends Wanted>(existing: readonly Existing[], wanted: readonly W[], keepRemoved = false) {
  const saved = new Map<string, Existing[]>()
  const key = (item: Wanted) => `${item.type}\n${item.content}`
  for (const item of [...existing].sort((a, b) => a.order_index - b.order_index)) {
    saved.set(key(item), [...(saved.get(key(item)) ?? []), item])
  }

  const move: { id: string; content: string; type: string; order_index: number }[] = []
  const insert: W[] = []
  for (const item of wanted) {
    const match = saved.get(key(item))?.shift()
    if (!match) insert.push(item)
    else if (match.order_index !== item.order_index) {
      move.push({ id: match.id, content: match.content, type: match.type, order_index: item.order_index })
    }
  }
  const removed = [...saved.values()].flat().sort((a, b) => a.order_index - b.order_index)
  if (!keepRemoved) return { remove: removed.map(({ id }) => id), move, insert }
  removed.forEach(({ id, content, type, order_index }, i) => {
    const position = wanted.length + i
    if (order_index !== position) move.push({ id, content, type, order_index: position })
  })
  return { remove: [], move, insert }
}
