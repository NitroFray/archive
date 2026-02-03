import type { ArchivedTab } from "./types.ts";

const STORAGE_KEY = "archivedTabs";

export async function getArchivedTabs(): Promise<ArchivedTab[]> {
  const result = await chrome.storage.local.get({ [STORAGE_KEY]: [] });
  // Ensure all tabs have labels array (migration for existing data)
  const tabs = result[STORAGE_KEY] as ArchivedTab[];
  return tabs.map((tab) => ({
    ...tab,
    labels: tab.labels || [],
  }));
}

export async function isUrlArchived(url: string): Promise<boolean> {
  const tabs = await getArchivedTabs();
  return tabs.some((t) => t.url === url);
}

export async function saveArchivedTab(tab: ArchivedTab): Promise<void> {
  const tabs = await getArchivedTabs();
  tabs.unshift(tab); // Add to beginning (most recent first)
  await chrome.storage.local.set({ [STORAGE_KEY]: tabs });
}

export async function removeArchivedTab(id: string): Promise<void> {
  const tabs = await getArchivedTabs();
  const filtered = tabs.filter((t) => t.id !== id);
  await chrome.storage.local.set({ [STORAGE_KEY]: filtered });
}

export async function clearAllArchivedTabs(): Promise<void> {
  await chrome.storage.local.set({ [STORAGE_KEY]: [] });
}

export async function updateTabLabels(
  id: string,
  labels: string[],
): Promise<void> {
  const tabs = await getArchivedTabs();
  const tabIndex = tabs.findIndex((t) => t.id === id);
  if (tabIndex !== -1) {
    tabs[tabIndex].labels = labels;
    await chrome.storage.local.set({ [STORAGE_KEY]: tabs });
  }
}

export async function getAllLabels(): Promise<string[]> {
  const tabs = await getArchivedTabs();
  const labelSet = new Set<string>();
  tabs.forEach((tab) => {
    tab.labels?.forEach((label) => labelSet.add(label));
  });
  return Array.from(labelSet).sort();
}

export function generateId(): string {
  return `${Date.now()}-${Math.random().toString(36).substring(2, 9)}`;
}
