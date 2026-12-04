import { ScanResult } from '../engine/types';

const STORAGE_KEY = 'promptshield_scan_history_v1';
const MAX_HISTORY_ITEMS = 100;

export function loadScanHistory(): ScanResult[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed;
  } catch {
    return [];
  }
}

export function saveScanHistory(items: ScanResult[]): void {
  try {
    const bounded = items.slice(0, MAX_HISTORY_ITEMS);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(bounded));
  } catch {
    // Ignore quota errors gracefully
  }
}

export function appendScanToHistory(result: ScanResult): ScanResult[] {
  const existing = loadScanHistory();
  // Prevent consecutive duplicate submissions of the exact same prompt
  if (existing.length > 0 && existing[0].prompt === result.prompt) {
    return existing;
  }
  const filtered = existing.filter((item) => item.id !== result.id);
  const updated = [result, ...filtered].slice(0, MAX_HISTORY_ITEMS);
  saveScanHistory(updated);
  return updated;
}

export function deleteScanFromHistory(id: string): ScanResult[] {
  const existing = loadScanHistory();
  const updated = existing.filter((item) => item.id !== id);
  saveScanHistory(updated);
  return updated;
}

export function clearScanHistory(): ScanResult[] {
  saveScanHistory([]);
  return [];
}
