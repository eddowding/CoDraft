import { Fragment, type ReactNode } from 'react'

/** Renders **bold** and *italic* as elements. Everything else, HTML included, stays plain text. */
export function inlineFormat(text: string): ReactNode {
  return text.split(/(\*\*.*?\*\*)/g).map((part, i) =>
    part.length >= 4 && part.startsWith('**') && part.endsWith('**')
      ? <strong key={i}>{italics(part.slice(2, -2))}</strong>
      : <Fragment key={i}>{italics(part)}</Fragment>
  )
}

function italics(text: string): ReactNode {
  return text.split(/(\*.*?\*)/g).map((part, i) =>
    part.length >= 2 && part.startsWith('*') && part.endsWith('*')
      ? <em key={i}>{part.slice(1, -1)}</em>
      : part
  )
}
