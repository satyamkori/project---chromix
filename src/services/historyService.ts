import { HistoryItem, RecentlyClosedTab } from '../types/browser';

export const historyService = {
  getHistory: (query = '', limit = 300): Promise<HistoryItem[]> => window.chromix.getHistory(query, limit),
  getFrequentlyVisited: (limit = 8): Promise<HistoryItem[]> => window.chromix.getFrequentlyVisited(limit),
  deleteItem: (id: number): Promise<void> => window.chromix.deleteHistoryItem(id),
  clearAll: (): Promise<void> => window.chromix.clearHistory(),
  getRecentlyClosed: (): Promise<RecentlyClosedTab[]> => window.chromix.getRecentlyClosedTabs(),
};
