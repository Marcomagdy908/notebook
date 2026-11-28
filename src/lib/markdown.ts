import type { PageDetail } from '@shared/types'

interface GenericBlock {
  id?: string
  type?: string
  props?: Record<string, unknown>
  content?: unknown
  children?: GenericBlock[]
}

function inlineToText(content: unknown): string {
  if (!Array.isArray(content)) return ''
  return content
    .map((node) => {
      if (!node || typeof node !== 'object') return ''
      const item = node as Record<string, unknown>
      if (item.type === 'text' && typeof item.text === 'string') {
        const styles = (item.styles ?? {}) as Record<string, unknown>
        let text = item.text
        if (styles.code) text = `\`${text}\``
        if (styles.bold) text = `**${text}**`
        if (styles.italic) text = `*${text}*`
        if (styles.strike) text = `~~${text}~~`
        if (styles.backgroundColor) text = `==${text}==`
        return text
      }
      if (item.type === 'link') {
        const href = typeof item.href === 'string' ? item.href : ''
        const label = inlineToText(item.content) || href
        return `[${label}](${href})`
      }
      if (item.type === 'pageMention') {
        const props = (item.props ?? {}) as Record<string, unknown>
        const label = typeof props.label === 'string' ? props.label : 'Untitled'
        return `[[${label}]]`
      }
      return ''
    })
    .join('')
}

function serializeBlocksFallback(blocks: GenericBlock[], depth = 0): string[] {
  const indent = '  '.repeat(depth)
  const lines: string[] = []

  blocks.forEach((block, index) => {
    const type = block.type ?? 'paragraph'
    const props = block.props ?? {}

    if (type === 'heading') {
      const level = Number(props.level) || 1
      lines.push(`${'#'.repeat(Math.min(Math.max(level, 1), 6))} ${inlineToText(block.content)}`)
    } else if (type === 'bulletListItem' || type === 'toggleListItem') {
      lines.push(`${indent}- ${inlineToText(block.content)}`)
    } else if (type === 'numberedListItem') {
      lines.push(`${indent}${index + 1}. ${inlineToText(block.content)}`)
    } else if (type === 'checkListItem') {
      const checked = Boolean(props.checked)
      lines.push(`${indent}- [${checked ? 'x' : ' '}] ${inlineToText(block.content)}`)
    } else if (type === 'quote') {
      lines.push(`${indent}> ${inlineToText(block.content)}`)
    } else if (type === 'callout') {
      const icon = typeof props.icon === 'string' ? props.icon : '💡'
      lines.push(`${indent}> ${icon} ${inlineToText(block.content)}`)
    } else if (type === 'subpage') {
      const title = typeof props.title === 'string' && props.title ? props.title : 'Untitled'
      lines.push(`${indent}- 📄 [[${title}]]`)
    } else if (type === 'stickynote') {
      const title = typeof props.title === 'string' ? props.title : 'Sticky Note'
      const body = typeof props.content === 'string' ? props.content : ''
      lines.push(`${indent}> 📌 **${title}**\n${indent}> ${body.replace(/\n/g, `\n${indent}> `)}`)
    } else if (type === 'pdf') {
      const name = typeof props.name === 'string' ? props.name : 'Document.pdf'
      const url = typeof props.url === 'string' ? props.url : ''
      lines.push(`${indent}- 📕 [PDF: ${name}](${url})`)
    } else if (type === 'divider') {
      lines.push('---')
    } else if (type === 'codeBlock') {
      const lang = typeof props.language === 'string' ? props.language : ''
      const rawText = Array.isArray(block.content)
        ? block.content.map((n: Record<string, unknown>) => String(n?.text ?? '')).join('')
        : ''
      lines.push(`\`\`\`${lang}\n${rawText}\n\`\`\``)
    } else if (type === 'image') {
      const url = typeof props.url === 'string' ? props.url : ''
      const caption = typeof props.caption === 'string' ? props.caption : 'image'
      lines.push(`![${caption}](${url})`)
    } else if (type === 'table') {
      const content = block.content as { rows?: Array<{ cells?: unknown[] }> } | undefined
      const rows = content?.rows ?? []
      rows.forEach((row, rIdx) => {
        const cells = (row.cells ?? []).map((cell) => {
          if (Array.isArray(cell)) return inlineToText(cell)
          if (cell && typeof cell === 'object' && 'content' in cell) {
            return inlineToText((cell as { content: unknown }).content)
          }
          return ''
        })
        lines.push(`| ${cells.join(' | ')} |`)
        if (rIdx === 0) {
          lines.push(`| ${cells.map(() => '---').join(' | ')} |`)
        }
      })
    } else {
      const text = inlineToText(block.content)
      if (text) lines.push(`${indent}${text}`)
    }

    if (Array.isArray(block.children) && block.children.length > 0) {
      lines.push(...serializeBlocksFallback(block.children, depth + 1))
    }
  })

  return lines
}

export function exportPageToMarkdown(page: PageDetail): string {
  const title = page.title.trim() || 'Untitled'
  let blocks: GenericBlock[] = []
  try {
    const parsed = JSON.parse(page.blocksJson)
    if (Array.isArray(parsed)) blocks = parsed as GenericBlock[]
  } catch {
    blocks = []
  }

  const bodyLines = serializeBlocksFallback(blocks)
  return `# ${title}\n\n${bodyLines.join('\n\n')}\n`
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

export function exportPageToHtml(page: PageDetail, bodyHtml: string): string {
  const title = escapeHtml(page.title.trim() || 'Untitled')
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>${title}</title>
  <style>
    body {
      max-width: 760px;
      margin: 48px auto;
      padding: 0 24px;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Inter, sans-serif;
      color: #37352f;
      line-height: 1.6;
    }
    h1.doc-title { font-size: 2.25rem; margin-bottom: 1.5rem; }
    blockquote { border-left: 3px solid #37352f; margin: 12px 0; padding-left: 14px; }
    pre { background: #f7f6f3; padding: 14px; border-radius: 6px; overflow-x: auto; }
    code { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; }
    table { border-collapse: collapse; width: 100%; margin: 16px 0; }
    th, td { border: 1px solid #e5e5e3; padding: 8px 12px; text-align: left; }
  </style>
</head>
<body>
  <h1 class="doc-title">${title}</h1>
  ${bodyHtml}
</body>
</html>`
}

