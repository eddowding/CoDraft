type Existing = { id: string; content: string; type: string; order_index: number }
type Wanted = { content: string; type: string; order_index: number }

/**
 * Matches a document's new paragraphs to its saved ones, so unchanged
 * paragraphs keep their id and with it their votes and comments. Deleting a
 * paragraph's row deletes both.
 */
export function reconcileElements<W extends Wanted>(existing: readonly Existing[], wanted: readonly W[]) {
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
  return { remove: [...saved.values()].flat().map(({ id }) => id), move, insert }
}
