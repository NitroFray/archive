import { generateId, isUrlArchived, saveArchivedTab } from "./storage.ts";
import type { ArchivedTab } from "./types.ts";

// Debounce state to prevent spam
let isArchiving = false;
let lastArchiveTime = 0;
const DEBOUNCE_MS = 500;

// Handle keyboard shortcut command
chrome.commands.onCommand.addListener(async (command) => {
  if (command === "archive-tab") {
    await archiveCurrentTab();
  }
});

// Handle extension icon click - open the archive page
chrome.action.onClicked.addListener(async () => {
  const optionsUrl = chrome.runtime.getURL("index.html");
  await chrome.tabs.create({ url: optionsUrl });
});

async function archiveCurrentTab(): Promise<void> {
  // Debounce check
  const now = Date.now();
  if (isArchiving || now - lastArchiveTime < DEBOUNCE_MS) {
    return;
  }

  isArchiving = true;
  lastArchiveTime = now;

  try {
    // Get the current active tab
    const [tab] = await chrome.tabs.query({
      active: true,
      currentWindow: true,
    });

    if (!tab || !tab.url || !tab.id) {
      console.log("No active tab or URL found");
      return;
    }

    // Skip chrome:// and other internal URLs
    if (
      tab.url.startsWith("chrome://") ||
      tab.url.startsWith("chrome-extension://")
    ) {
      console.log("Cannot archive internal Chrome pages");
      return;
    }

    // Check if URL is already archived
    const alreadyArchived = await isUrlArchived(tab.url);
    if (alreadyArchived) {
      // Show duplicate badge
      await chrome.action.setBadgeText({ text: "!" });
      await chrome.action.setBadgeBackgroundColor({ color: "#FF9800" });

      setTimeout(async () => {
        await chrome.action.setBadgeText({ text: "" });
      }, 1500);

      // Send message to content script to show duplicate popup
      try {
        await chrome.tabs.sendMessage(tab.id, { type: "TAB_ALREADY_ARCHIVED" });
      } catch {
        // Content script might not be loaded yet, ignore error
      }

      console.log("Tab already archived:", tab.title);
      return;
    }

    const archivedTab: ArchivedTab = {
      id: generateId(),
      url: tab.url,
      title: tab.title || tab.url,
      favicon: tab.favIconUrl || getFallbackFavicon(tab.url),
      archivedAt: Date.now(),
      labels: [],
    };

    await saveArchivedTab(archivedTab);

    // Show a brief notification badge
    await chrome.action.setBadgeText({ text: "✓" });
    await chrome.action.setBadgeBackgroundColor({ color: "#4CAF50" });

    // Clear badge after 1.5 seconds
    setTimeout(async () => {
      await chrome.action.setBadgeText({ text: "" });
    }, 1500);

    // Send message to content script to show popup
    try {
      await chrome.tabs.sendMessage(tab.id, { type: "TAB_ARCHIVED" });
    } catch {
      // Content script might not be loaded yet, ignore error
    }

    console.log("Tab archived:", archivedTab.title);
  } catch (error) {
    console.error("Failed to archive tab:", error);
  } finally {
    isArchiving = false;
  }
}

function getFallbackFavicon(url: string): string {
  try {
    const urlObj = new URL(url);
    return `https://www.google.com/s2/favicons?domain=${urlObj.hostname}&sz=32`;
  } catch {
    return "";
  }
}
