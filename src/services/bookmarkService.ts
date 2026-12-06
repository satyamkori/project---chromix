import { BookmarkFolder, BookmarkItem } from '../types/browser';

export const bookmarkService = {
  getAll: (): Promise<{ bookmarks: BookmarkItem[]; folders: BookmarkFolder[] }> => window.chromix.getBookmarks(),
  add: (data: { title: string; url: string; folder_id?: number | null; favicon?: string }) =>
    window.chromix.addBookmark(data),
  update: (id: number, data: { title?: string; url?: string; folder_id?: number | null; position?: number }) =>
    window.chromix.updateBookmark(id, data),
  delete: (id: number) => window.chromix.deleteBookmark(id),
  deleteByUrl: (url: string) => window.chromix.deleteBookmarkByUrl(url),
  addFolder: (name: string, parentId?: number | null) => window.chromix.addBookmarkFolder(name, parentId),
  updateFolder: (id: number, name: string) => window.chromix.updateBookmarkFolder(id, name),
  deleteFolder: (id: number) => window.chromix.deleteBookmarkFolder(id),
  onChanged: (cb: () => void) => window.chromix.onBookmarksChanged(cb),
};
