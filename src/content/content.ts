// Track active popup state
let hideTimeout: ReturnType<typeof setTimeout> | null = null;
let removeTimeout: ReturnType<typeof setTimeout> | null = null;

// Listen for messages from background script
chrome.runtime.onMessage.addListener((message) => {
  if (message.type === "TAB_ARCHIVED") {
    showPopup("success");
  } else if (message.type === "TAB_ALREADY_ARCHIVED") {
    showPopup("duplicate");
  }
});

type PopupType = "success" | "duplicate";

function showPopup(type: PopupType) {
  // Clear any pending timeouts
  if (hideTimeout) {
    clearTimeout(hideTimeout);
    hideTimeout = null;
  }
  if (removeTimeout) {
    clearTimeout(removeTimeout);
    removeTimeout = null;
  }

  // Remove any existing popup
  const existing = document.getElementById("archive-popup-container");
  if (existing) {
    existing.remove();
  }

  // Create container
  const container = document.createElement("div");
  container.id = "archive-popup-container";

  // Create shadow root for style isolation
  const shadow = container.attachShadow({ mode: "closed" });

  const isSuccess = type === "success";
  const gradient = isSuccess
    ? "linear-gradient(135deg, #667eea 0%, #764ba2 100%)"
    : "linear-gradient(135deg, #f093fb 0%, #f5576c 100%)";

  // Add styles
  const style = document.createElement("style");
  style.textContent = `
    @keyframes slideIn {
      from {
        transform: translateX(100%);
        opacity: 0;
      }
      to {
        transform: translateX(0);
        opacity: 1;
      }
    }

    @keyframes slideOut {
      from {
        transform: translateX(0);
        opacity: 1;
      }
      to {
        transform: translateX(100%);
        opacity: 0;
      }
    }

    .popup {
      position: fixed;
      top: 20px;
      right: 20px;
      z-index: 2147483647;
      background: ${gradient};
      color: white;
      padding: 16px 24px;
      border-radius: 12px;
      box-shadow: 0 10px 40px rgba(0, 0, 0, 0.3);
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      font-size: 14px;
      display: flex;
      align-items: center;
      gap: 12px;
      animation: slideIn 0.3s ease-out forwards;
    }

    .popup.hiding {
      animation: slideOut 0.3s ease-in forwards;
    }

    .icon {
      width: 24px;
      height: 24px;
      flex-shrink: 0;
    }

    .content {
      display: flex;
      flex-direction: column;
      gap: 2px;
    }

    .title {
      font-weight: 600;
      font-size: 14px;
    }

    .subtitle {
      font-size: 12px;
      opacity: 0.9;
    }

    .icon-container {
      background: rgba(255, 255, 255, 0.2);
      border-radius: 50%;
      width: 28px;
      height: 28px;
      display: flex;
      align-items: center;
      justify-content: center;
    }
  `;

  const iconSvg = isSuccess
    ? `<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">
        <polyline points="20 6 9 17 4 12"></polyline>
      </svg>`
    : `<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
        <circle cx="12" cy="12" r="10"></circle>
        <line x1="12" y1="8" x2="12" y2="12"></line>
        <line x1="12" y1="16" x2="12.01" y2="16"></line>
      </svg>`;

  const title = isSuccess ? "Page Archived" : "Already Archived";
  const subtitle = isSuccess
    ? "Saved to your archive"
    : "This page is already in your archive";

  // Create popup element
  const popup = document.createElement("div");
  popup.className = "popup";
  popup.innerHTML = `
    <div class="icon-container">
      ${iconSvg}
    </div>
    <div class="content">
      <span class="title">${title}</span>
      <span class="subtitle">${subtitle}</span>
    </div>
  `;

  shadow.appendChild(style);
  shadow.appendChild(popup);
  document.body.appendChild(container);

  // Auto-remove after 2.5 seconds
  hideTimeout = setTimeout(() => {
    popup.classList.add("hiding");
    removeTimeout = setTimeout(() => {
      container.remove();
    }, 300);
  }, 2500);
}
