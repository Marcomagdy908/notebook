import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'

export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs))
}

export function formatRelativeTime(timestamp: number): string {
  const diff = Date.now() - timestamp
  const seconds = Math.floor(diff / 1000)
  if (seconds < 45) return 'Just now'
  const minutes = Math.floor(seconds / 60)
  if (minutes < 60) return `${minutes}m ago`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours}h ago`
  const days = Math.floor(hours / 24)
  if (days < 7) return `${days}d ago`
  return new Date(timestamp).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric'
  })
}

export interface SnippetSegment {
  text: string
  highlighted: boolean
}

export function parseSnippetSegments(snippet: string): SnippetSegment[] {
  if (!snippet) return []
  const segments: SnippetSegment[] = []
  const openTag = '[[MARK]]'
  const closeTag = '[[/MARK]]'
  let cursor = 0

  while (cursor < snippet.length) {
    const startIdx = snippet.indexOf(openTag, cursor)
    if (startIdx === -1) {
      segments.push({ text: snippet.slice(cursor), highlighted: false })
      break
    }
    if (startIdx > cursor) {
      segments.push({ text: snippet.slice(cursor, startIdx), highlighted: false })
    }
    const contentStart = startIdx + openTag.length
    const endIdx = snippet.indexOf(closeTag, contentStart)
    if (endIdx === -1) {
      segments.push({ text: snippet.slice(contentStart), highlighted: true })
      break
    }
    segments.push({
      text: snippet.slice(contentStart, endIdx),
      highlighted: true
    })
    cursor = endIdx + closeTag.length
  }

  return segments
}

export interface CoverPreset {
  id: string
  label: string
  value: string
  cssBackground: string
}

export const COVER_PRESETS: CoverPreset[] = [
  {
    id: 'sunrise',
    label: 'Sunrise',
    value: 'gradient:sunrise',
    cssBackground: 'linear-gradient(135deg, #ff9a9e 0%, #fecfef 50%, #f6d365 100%)'
  },
  {
    id: 'ocean',
    label: 'Ocean',
    value: 'gradient:ocean',
    cssBackground: 'linear-gradient(135deg, #4facfe 0%, #00f2fe 100%)'
  },
  {
    id: 'aurora',
    label: 'Aurora',
    value: 'gradient:aurora',
    cssBackground: 'linear-gradient(135deg, #667eea 0%, #764ba2 50%, #f093fb 100%)'
  },
  {
    id: 'forest',
    label: 'Forest',
    value: 'gradient:forest',
    cssBackground: 'linear-gradient(135deg, #43e97b 0%, #38f9d7 100%)'
  },
  {
    id: 'ember',
    label: 'Ember',
    value: 'gradient:ember',
    cssBackground: 'linear-gradient(135deg, #fa709a 0%, #fee140 100%)'
  },
  {
    id: 'midnight',
    label: 'Midnight',
    value: 'gradient:midnight',
    cssBackground: 'linear-gradient(135deg, #0f2027 0%, #203a43 50%, #2c5364 100%)'
  },
  {
    id: 'sand',
    label: 'Warm Sand',
    value: 'solid:#e8dfd1',
    cssBackground: '#e8dfd1'
  },
  {
    id: 'terracotta',
    label: 'Terracotta',
    value: 'solid:#c86d51',
    cssBackground: '#c86d51'
  },
  {
    id: 'slate',
    label: 'Slate',
    value: 'solid:#475569',
    cssBackground: '#475569'
  },
  {
    id: 'sage',
    label: 'Sage',
    value: 'solid:#6b8f71',
    cssBackground: '#6b8f71'
  },
  {
    id: 'grid',
    label: 'Blueprint Grid',
    value: 'pattern:grid',
    cssBackground:
      'radial-gradient(circle at 1px 1px, rgba(59,130,246,0.28) 1px, transparent 0), linear-gradient(135deg, #dbeafe 0%, #eff6ff 100%)'
  },
  {
    id: 'dots',
    label: 'Warm Dots',
    value: 'pattern:dots',
    cssBackground:
      'radial-gradient(circle at 2px 2px, rgba(180,83,9,0.18) 1.5px, transparent 0), linear-gradient(135deg, #fef3c7 0%, #fde68a 100%)'
  }
]

export function resolveCoverStyle(
  coverImage: string | null,
  coverPosition = 50
): React.CSSProperties | null {
  if (!coverImage) return null
  const preset = COVER_PRESETS.find((p) => p.value === coverImage)
  if (preset) {
    if (preset.value === 'pattern:grid' || preset.value === 'pattern:dots') {
      return {
        backgroundImage: preset.cssBackground,
        backgroundSize: '20px 20px, 100% 100%'
      }
    }
    return {
      background: preset.cssBackground
    }
  }
  if (coverImage.startsWith('solid:')) {
    return { backgroundColor: coverImage.slice('solid:'.length) }
  }
  return {
    backgroundImage: `url("${coverImage}")`,
    backgroundSize: 'cover',
    backgroundPosition: `center ${coverPosition}%`
  }
}

export const LUCIDE_ICON_NAMES = [
  'FileText',
  'BookOpen',
  'Folder',
  'Lightbulb',
  'CheckSquare',
  'Calendar',
  'Code2',
  'Terminal',
  'Sparkles',
  'Rocket',
  'Layers',
  'Compass',
  'Target',
  'Bookmark',
  'Inbox',
  'Archive',
  'Cpu',
  'Database',
  'Globe',
  'Heart',
  'Home',
  'Key',
  'Map',
  'Music',
  'Palette',
  'PenTool',
  'Shield',
  'Star',
  'Tag',
  'Zap'
] as const

export type LucideIconName = (typeof LUCIDE_ICON_NAMES)[number]

export const EMOJI_CATEGORIES: Array<{ label: string; emojis: string[] }> = [
  {
    label: 'Workspace & Notes',
    emojis: ['📄', '📝', '📓', '📔', '📒', '📚', '📖', '🗂️', '📁', '📌', '📍', '🔖', '🏷️', '📋', '✅', '☑️']
  },
  {
    label: 'Ideas & Work',
    emojis: ['💡', '⚡', '🚀', '🎯', '🔥', '✨', '🧠', '🛠️', '⚙️', '💻', '🖥️', '🧪', '🔬', '📊', '📈', '🔍']
  },
  {
    label: 'Symbols & Objects',
    emojis: ['👋', '🙌', '💬', '💭', '❤️', '🧡', '💛', '💚', '💙', '💜', '⭐', '🌟', '🌈', '🌿', '☕', '🎵']
  }
]

