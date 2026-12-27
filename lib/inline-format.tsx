import { Fragment, type ReactNode } from 'react'

// Private-use characters mark where styles start and end while the text is parsed.
const [boldOn, boldOff, italicOn, italicOff] = ['\uE000', '\uE001', '\uE002', '\uE003']

/** Renders **bold** and *italic* as elements. Everything else, HTML included, stays plain text. */
export function inlineFormat(text: string): ReactNode {
  const marked = text
    .replace(/[\uE000-\uE003]/g, '')
    .replace(/\*\*(.*?)\*\*/g, `${boldOn}$1${boldOff}`)
    .replace(/\*(.*?)\*/g, `${italicOn}$1${italicOff}`)

  let bold = false
  let italic = false
  return marked.split(/([\uE000-\uE003])/g).map((part, i) => {
    if (part === boldOn || part === boldOff) bold = part === boldOn
    else if (part === italicOn || part === italicOff) italic = part === italicOn
    else if (part) {
      const styled = italic ? <em>{part}</em> : part
      return bold ? <strong key={i}>{styled}</strong> : <Fragment key={i}>{styled}</Fragment>
    }
    return null
  })
}
