/* PCdex: Renderizador seguro de Markdown básico en React puro sin inyección de HTML. */
import type { ReactNode } from 'react'

function renderInline(text: string): ReactNode[] {
  const nodes: ReactNode[] = []
  const tokenRegex = /(\*\*[^*]+\*\*|`[^`]+`)/g
  let lastIndex = 0
  let key = 0

  for (const match of text.matchAll(tokenRegex)) {
    const idx = match.index ?? 0
    if (idx > lastIndex) {
      nodes.push(text.slice(lastIndex, idx))
    }
    const token = match[0]
    if (token.startsWith('**') && token.endsWith('**')) {
      nodes.push(<strong key={`b-${key++}`}>{token.slice(2, -2)}</strong>)
    } else if (token.startsWith('`') && token.endsWith('`')) {
      nodes.push(<code key={`c-${key++}`}>{token.slice(1, -1)}</code>)
    }
    lastIndex = idx + token.length
  }
  if (lastIndex < text.length) {
    nodes.push(text.slice(lastIndex))
  }
  return nodes
}

export default function ChatMarkdown({ content }: { content: string }) {
  const lines = content.replace(/\r\n/g, '\n').split('\n')
  const blocks: ReactNode[] = []
  let listItems: string[] = []
  let orderedList = false
  let blockKey = 0

  function flushList() {
    if (!listItems.length) return
    const items = listItems.map((item, i) => <li key={i}>{renderInline(item)}</li>)
    blocks.push(
      orderedList ? <ol key={`ol-${blockKey++}`}>{items}</ol> : <ul key={`ul-${blockKey++}`}>{items}</ul>,
    )
    listItems = []
  }

  for (const rawLine of lines) {
    const line = rawLine.trim()
    if (!line) {
      flushList()
      continue
    }

    const headingMatch = line.match(/^(#{1,4})\s+(.+)$/)
    if (headingMatch && headingMatch[2]) {
      flushList()
      blocks.push(<h4 key={`h-${blockKey++}`}>{renderInline(headingMatch[2])}</h4>)
      continue
    }

    const unorderedMatch = line.match(/^[-*•]\s+(.+)$/)
    if (unorderedMatch && unorderedMatch[1]) {
      if (listItems.length && orderedList) flushList()
      orderedList = false
      listItems.push(unorderedMatch[1])
      continue
    }

    const orderedMatch = line.match(/^\d+[.)]\s+(.+)$/)
    if (orderedMatch && orderedMatch[1]) {
      if (listItems.length && !orderedList) flushList()
      orderedList = true
      listItems.push(orderedMatch[1])
      continue
    }

    flushList()
    blocks.push(<p key={`p-${blockKey++}`}>{renderInline(line)}</p>)
  }
  flushList()

  return <div className="chat-markdown">{blocks}</div>
}
