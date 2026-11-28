import {
  Archive,
  Bookmark,
  BookOpen,
  Calendar,
  CheckSquare,
  Code2,
  Compass,
  Cpu,
  Database,
  FileText,
  Folder,
  Globe,
  Heart,
  Home,
  Inbox,
  Key,
  Layers,
  Lightbulb,
  Map,
  Music,
  Palette,
  PenTool,
  Rocket,
  Shield,
  Sparkles,
  Star,
  Tag,
  Target,
  Terminal,
  Zap,
  type LucideProps
} from 'lucide-react'
import { cn } from '@/lib/utils'

const LUCIDE_MAP: Record<string, React.ComponentType<LucideProps>> = {
  FileText,
  BookOpen,
  Folder,
  Lightbulb,
  CheckSquare,
  Calendar,
  Code2,
  Terminal,
  Sparkles,
  Rocket,
  Layers,
  Compass,
  Target,
  Bookmark,
  Inbox,
  Archive,
  Cpu,
  Database,
  Globe,
  Heart,
  Home,
  Key,
  Map,
  Music,
  Palette,
  PenTool,
  Shield,
  Star,
  Tag,
  Zap
}

interface PageIconProps {
  icon: string | null | undefined
  size?: number
  className?: string
  fallbackClassName?: string
}

export function PageIcon({
  icon,
  size = 16,
  className,
  fallbackClassName
}: PageIconProps) {
  if (!icon) {
    return (
      <FileText
        size={size}
        className={cn('shrink-0 text-[var(--notion-text-muted)]', fallbackClassName, className)}
      />
    )
  }

  if (icon.startsWith('lucide:')) {
    const name = icon.slice('lucide:'.length)
    const IconComponent = LUCIDE_MAP[name] ?? FileText
    return (
      <IconComponent
        size={size}
        className={cn('shrink-0 text-[var(--notion-text-secondary)]', className)}
      />
    )
  }

  return (
    <span
      className={cn('inline-flex items-center justify-center shrink-0 leading-none select-none', className)}
      style={{ fontSize: `${size}px`, width: `${size * 1.15}px`, height: `${size * 1.15}px` }}
    >
      {icon}
    </span>
  )
}

