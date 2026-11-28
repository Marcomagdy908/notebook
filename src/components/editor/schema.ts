import {
  BlockNoteSchema,
  createCodeBlockSpec,
  defaultBlockSpecs,
  defaultInlineContentSpecs
} from '@blocknote/core'
import { codeBlockOptions } from '@blocknote/code-block'
import { CalloutBlock } from './blocks/CalloutBlock'
import { SubPageBlock } from './blocks/SubPageBlock'
import { BookmarkBlock } from './blocks/BookmarkBlock'
import { StickyNoteBlock } from './blocks/StickyNoteBlock'
import { PdfBlock } from './blocks/PdfBlock'
import { PageMentionInline } from './blocks/PageMentionInline'

export const notebookSchema = BlockNoteSchema.create({
  blockSpecs: {
    ...defaultBlockSpecs,
    codeBlock: createCodeBlockSpec(codeBlockOptions),
    callout: CalloutBlock(),
    subpage: SubPageBlock(),
    bookmark: BookmarkBlock(),
    stickynote: StickyNoteBlock(),
    pdf: PdfBlock()
  },
  inlineContentSpecs: {
    ...defaultInlineContentSpecs,
    pageMention: PageMentionInline
  }
})

export type NotebookSchema = typeof notebookSchema

