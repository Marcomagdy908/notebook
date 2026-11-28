interface RawInlineContent {
  type?: string
  text?: string
  content?: RawInlineContent[] | string
  props?: Record<string, unknown>
}

interface RawTableCell {
  type?: string
  content?: RawInlineContent[]
}

interface RawTableContent {
  type?: string
  rows?: Array<{
    cells?: Array<RawTableCell | RawInlineContent[]>
  }>
}

interface RawBlock {
  id?: string
  type?: string
  props?: Record<string, unknown>
  content?: RawInlineContent[] | RawTableContent | string
  children?: RawBlock[]
}

function collectInlineText(
  inline: RawInlineContent[] | string | undefined,
  parts: string[],
  linkedPageIds: Set<string>
): void {
  if (!inline) return
  if (typeof inline === 'string') {
    if (inline.trim()) parts.push(inline)
    return
  }
  if (!Array.isArray(inline)) return

  for (const node of inline) {
    if (!node || typeof node !== 'object') continue
    if (node.type === 'text' && typeof node.text === 'string') {
      parts.push(node.text)
    } else if (node.type === 'link') {
      if (typeof node.content === 'string') {
        parts.push(node.content)
      } else if (Array.isArray(node.content)) {
        collectInlineText(node.content, parts, linkedPageIds)
      }
    } else if (node.type === 'pageMention') {
      const pageId = node.props?.pageId
      const label = node.props?.label
      if (typeof pageId === 'string' && pageId) {
        linkedPageIds.add(pageId)
      }
      if (typeof label === 'string' && label.trim()) {
        parts.push(label)
      }
    } else if (typeof node.text === 'string') {
      parts.push(node.text)
    }
  }
}

function walkBlocks(
  blocks: RawBlock[],
  parts: string[],
  linkedPageIds: Set<string>
): void {
  for (const block of blocks) {
    if (!block || typeof block !== 'object') continue

    if (block.type === 'subpage') {
      const pageId = block.props?.pageId
      const title = block.props?.title
      if (typeof pageId === 'string' && pageId) {
        linkedPageIds.add(pageId)
      }
      if (typeof title === 'string' && title.trim()) {
        parts.push(title)
      }
    } else if (block.type === 'stickynote') {
      const title = block.props?.title
      const content = block.props?.content
      if (typeof title === 'string' && title.trim()) parts.push(title)
      if (typeof content === 'string' && content.trim()) parts.push(content)
    } else if (block.type === 'pdf') {
      const name = block.props?.name
      if (typeof name === 'string' && name.trim()) parts.push(name)
      const annStr = block.props?.annotationsJson
      if (typeof annStr === 'string' && annStr.trim()) {
        try {
          const parsed = JSON.parse(annStr) as {
            highlights?: Array<{ text?: string; note?: string }>
            stickies?: Array<{ text?: string }>
          }
          for (const hl of parsed.highlights ?? []) {
            if (hl.text) parts.push(hl.text)
            if (hl.note) parts.push(hl.note)
          }
          for (const st of parsed.stickies ?? []) {
            if (st.text) parts.push(st.text)
          }
        } catch {
          // ignore malformed json
        }
      }
    }

    if (typeof block.content === 'string') {
      if (block.content.trim()) parts.push(block.content)
    } else if (Array.isArray(block.content)) {
      const lineParts: string[] = []
      collectInlineText(block.content, lineParts, linkedPageIds)
      const joined = lineParts.join('')
      if (joined.trim()) parts.push(joined)
    } else if (block.content && typeof block.content === 'object' && block.content.type === 'tableContent') {
      const rows = block.content.rows ?? []
      for (const row of rows) {
        const cellTexts: string[] = []
        for (const cell of row.cells ?? []) {
          const cellParts: string[] = []
          if (Array.isArray(cell)) {
            collectInlineText(cell, cellParts, linkedPageIds)
          } else if (cell && typeof cell === 'object' && Array.isArray(cell.content)) {
            collectInlineText(cell.content, cellParts, linkedPageIds)
          }
          const cellText = cellParts.join('').trim()
          if (cellText) cellTexts.push(cellText)
        }
        if (cellTexts.length > 0) parts.push(cellTexts.join(' | '))
      }
    }

    if (Array.isArray(block.children) && block.children.length > 0) {
      walkBlocks(block.children, parts, linkedPageIds)
    }
  }
}

export function extractBlockMetadata(blocksJson: string): {
  plainText: string
  linkedPageIds: string[]
} {
  try {
    const parsed = JSON.parse(blocksJson)
    if (!Array.isArray(parsed)) {
      return { plainText: '', linkedPageIds: [] }
    }
    const parts: string[] = []
    const linkedPageIds = new Set<string>()
    walkBlocks(parsed as RawBlock[], parts, linkedPageIds)
    return {
      plainText: parts.join('\n').trim(),
      linkedPageIds: Array.from(linkedPageIds)
    }
  } catch {
    return { plainText: '', linkedPageIds: [] }
  }
}

