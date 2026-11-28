export type FontStyle = 'sans' | 'serif' | 'mono'

export interface Workspace {
  id: string
  name: string
  icon: string
  createdAt: number
}

export interface PageSummary {
  id: string
  workspaceId: string
  parentId: string | null
  title: string
  icon: string | null
  coverImage: string | null
  coverPosition: number
  position: number
  plainText: string
  isFavorite: boolean
  isTrashed: boolean
  trashedAt: number | null
  isFullWidth: boolean
  smallText: boolean
  fontStyle: FontStyle
  createdAt: number
  updatedAt: number
}

export interface PageDetail extends PageSummary {
  blocksJson: string
}

export interface BacklinkItem {
  id: string
  title: string
  icon: string | null
}

export interface GetPageResponse {
  page: PageDetail
  backlinks: BacklinkItem[]
}

export interface GetWorkspaceResponse {
  workspace: Workspace
  pages: PageSummary[]
  trashedCount: number
  dbPath: string
}

export interface CreatePageInput {
  parentId?: string | null
  title?: string
  icon?: string | null
  coverImage?: string | null
  blocksJson?: string
  position?: number
  isFavorite?: boolean
}

export interface UpdatePageInput {
  id: string
  title?: string
  icon?: string | null
  coverImage?: string | null
  coverPosition?: number
  blocksJson?: string
  isFavorite?: boolean
  isFullWidth?: boolean
  smallText?: boolean
  fontStyle?: FontStyle
}

export interface MovePageInput {
  id: string
  parentId: string | null
  position: number
}

export interface SearchResult {
  pageId: string
  title: string
  icon: string | null
  snippet: string
  breadcrumb: string
  updatedAt: number
}

export interface TrashedPageItem {
  id: string
  parentId: string | null
  title: string
  icon: string | null
  trashedAt: number
  updatedAt: number
}

export interface SaveAssetBufferInput {
  bytes: Uint8Array
  mimeType?: string
  fileName?: string
}

export interface CommentItem {
  id: string
  pageId: string
  blockId: string | null
  parentId: string | null
  authorName: string
  authorAvatar: string | null
  content: string
  isResolved: boolean
  createdAt: number
  updatedAt: number
}

export interface CreateCommentInput {
  id?: string
  pageId: string
  blockId?: string | null
  parentId?: string | null
  authorName?: string
  authorAvatar?: string | null
  content: string
}

export interface UpdateCommentInput {
  id: string
  content?: string
  isResolved?: boolean
}

export interface PickPdfResponse {
  url: string
  fileName: string
  fileSize?: number
}

export interface NotebookAPI {
  // Workspace & Pages
  getWorkspace: () => Promise<GetWorkspaceResponse>
  updateWorkspace: (input: { name?: string; icon?: string }) => Promise<Workspace>
  getPage: (id: string) => Promise<GetPageResponse | null>
  createPage: (input?: CreatePageInput) => Promise<PageDetail>
  updatePage: (input: UpdatePageInput) => Promise<PageDetail>
  movePage: (input: MovePageInput) => Promise<PageSummary[]>
  duplicatePage: (id: string) => Promise<PageDetail>
  trashPage: (id: string) => Promise<{ trashedIds: string[]; trashedCount: number }>
  restorePage: (id: string) => Promise<{ pages: PageSummary[]; trashedCount: number }>
  deletePageForever: (id: string) => Promise<{ deletedIds: string[]; trashedCount: number }>
  listTrashedPages: () => Promise<TrashedPageItem[]>
  searchPages: (query: string) => Promise<SearchResult[]>

  // Comments
  listComments: (pageId: string) => Promise<CommentItem[]>
  createComment: (input: CreateCommentInput) => Promise<CommentItem>
  updateComment: (input: UpdateCommentInput) => Promise<CommentItem>
  deleteComment: (id: string) => Promise<boolean>

  // Assets & Files
  saveAssetBuffer: (input: SaveAssetBufferInput) => Promise<{ url: string; fileName: string }>
  pickImageAsset: () => Promise<string | null>
  pickPdfAsset: () => Promise<PickPdfResponse | null>
  pickFileAsset: () => Promise<{ url: string; fileName: string } | null>
  pickMarkdownFile: () => Promise<{ title: string; content: string } | null>
  saveExportFile: (input: {
    defaultName: string
    content: string
    extension: 'md' | 'html'
  }) => Promise<boolean>

  // Database backup / open custom .notebook file
  exportNotebookFile: () => Promise<string | null>
  openNotebookFile: () => Promise<GetWorkspaceResponse | null>

  // Window controls
  minimizeWindow: () => Promise<void>
  toggleMaximizeWindow: () => Promise<boolean>
  closeWindow: () => Promise<void>
  isWindowMaximized: () => Promise<boolean>
  setZoomFactor: (factor: number) => Promise<number>
  getZoomFactor: () => Promise<number>
  onWindowMaximizedChange: (callback: (maximized: boolean) => void) => () => void
}

