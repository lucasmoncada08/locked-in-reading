# Locked In Reading — CLAUDE.md

> This file is the single source of truth for all Claude Code agents working on this project.
> Every teammate MUST read this before writing any code.

## Project Overview

A Chrome browser extension that lets users select text on any webpage and read it using **RSVP (Rapid Serial Visual Presentation)** with **ORP (Optimal Recognition Point)** highlighting. Words display one at a time in a centered modal overlay, with the optimal fixation letter highlighted in red and pinned to the center of the display. This eliminates eye movement and enables faster reading speeds (300-1000 WPM).

## Tech Stack

- **Vanilla JS/CSS only** — no frameworks, no build tools, no bundlers
- **Chrome Extension Manifest V3**
- **Shadow DOM (closed)** for UI isolation from host page styles
- **Globals pattern** (`window.RSVPEngine`, `window.RSVPUI`) — MV3 content scripts don't support ES module imports between files
- **chrome.storage.local** for persisting user's WPM preference

## File Structure

```
locked-in-reading/
├── CLAUDE.md                 # THIS FILE — shared context for all agents
├── ARCHITECTURE.md           # High-level design decisions and rationale
├── manifest.json             # Chrome Extension Manifest V3
├── icons/
│   ├── icon16.png
│   ├── icon48.png
│   └── icon128.png
├── src/
│   ├── background.js         # Service worker: context menu, keyboard command, messaging
│   ├── content.js            # Content script: message listener, orchestrates engine + UI
│   ├── rsvp-engine.js        # Pure logic: text parsing, ORP calculation, word timing
│   ├── rsvp-ui.js            # Shadow DOM overlay: rendering, controls, playback
│   └── rsvp-ui.css           # Styles for overlay (loaded into shadow DOM)
└── README.md
```

## File Ownership (Agent Teams)

| File(s) | Owner | Notes |
|---------|-------|-------|
| `src/rsvp-engine.js` | **Engine** teammate | Pure logic only. No DOM, no Chrome APIs. |
| `src/rsvp-ui.js`, `src/rsvp-ui.css` | **UI** teammate | Shadow DOM overlay, controls, playback |
| `manifest.json`, `src/background.js`, `src/content.js`, `icons/*` | **Integration** teammate | Wiring, manifest, service worker |
| `CLAUDE.md`, `ARCHITECTURE.md`, `README.md` | **Lead / Reviewer** | Documentation and review |

**Rule: Never edit a file you don't own.** If you need a change in another file, describe the change needed and coordinate with the owner.

## Data Flow

```
User selects text -> Right-click "Read with Locked In Reading" (or Alt+R)
  -> background.js sends message to content script
    -> content.js calls RSVPEngine.parseText(text)
      -> content.js calls RSVPUI.show(words, settings)
        -> Shadow DOM overlay appears with word-by-word RSVP display
```

## Content Script Load Order (manifest.json)

```json
"content_scripts": [{
  "js": ["src/rsvp-engine.js", "src/rsvp-ui.js", "src/content.js"]
}]
```

This guarantees `window.RSVPEngine` and `window.RSVPUI` are available before `content.js` runs.

---

## API Contracts

### `window.RSVPEngine`

```js
window.RSVPEngine = {
  /**
   * Normalize whitespace and split text into word array.
   * @param {string} text - Raw selected text
   * @returns {string[]} Array of words (no empty strings)
   */
  parseText(text) {},

  /**
   * Calculate the Optimal Recognition Point index for a word.
   * Based on stripped word length (no leading/trailing punctuation):
   *   1-3 chars -> index 0
   *   4-5 chars -> index 1
   *   6-9 chars -> index 2
   *   10+ chars -> index 3
   * Offset forward by count of leading punctuation characters.
   * @param {string} word - Single word (may contain punctuation)
   * @returns {number} Zero-based index of the ORP character
   */
  getORPIndex(word) {},

  /**
   * Split a word into three parts around the ORP character.
   * @param {string} word - Single word
   * @returns {{ before: string, orp: string, after: string }}
   */
  splitWord(word) {},

  /**
   * Calculate display duration for a word in milliseconds.
   * Base delay: 60000 / wpm
   * Multipliers (applied to base):
   *   - Sentence-ending punctuation (.!?): 1.5x
   *   - Comma/semicolon/colon (,;:): 1.2x
   *   - Long words (stripped length >= 8): 1.2x
   * Multipliers do NOT stack — use the largest applicable one,
   * EXCEPT long word multiplier stacks with punctuation multiplier.
   * @param {string} word - Single word
   * @param {number} wpm - Words per minute (50-1000)
   * @returns {number} Delay in milliseconds
   */
  getWordDelay(word, wpm) {},

  /**
   * Format remaining time as "M:SS".
   * @param {number} wordsRemaining - Number of words left
   * @param {number} wpm - Current WPM
   * @returns {string} Formatted time string, e.g. "2:30"
   */
  formatTime(wordsRemaining, wpm) {}
};
```

### `window.RSVPUI`

```js
window.RSVPUI = {
  /**
   * Show the RSVP overlay and begin displaying words.
   * Creates a Shadow DOM host element, attaches closed shadow root,
   * loads rsvp-ui.css, builds all DOM elements, sets up keyboard listeners.
   * Starts paused on the first word.
   *
   * @param {string[]} words - Array of words from RSVPEngine.parseText()
   * @param {{ wpm: number }} settings - Initial settings
   */
  show(words, settings) {},

  /**
   * Close and clean up the overlay.
   * Removes DOM elements, clears timers, removes event listeners.
   */
  close() {},

  /**
   * Check if the overlay is currently open.
   * @returns {boolean}
   */
  isOpen() {}
};
```

### Message Format (background.js -> content.js)

```js
// background.js sends:
chrome.tabs.sendMessage(tabId, {
  action: "startRSVP",
  text: selectionText    // string — the user's selected text
});

// content.js listens:
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.action === "startRSVP") {
    // message.text contains the selected text
  }
});
```

### Settings Persistence

```js
// content.js exposes for UI to call:
window.saveRSVPSettings = function(settings) {
  chrome.storage.local.set({ rsvpSettings: settings });
};

// content.js loads on startup:
chrome.storage.local.get('rsvpSettings', (result) => {
  // result.rsvpSettings?.wpm || 300
});
```

---

## UI Design Specs

### Layout
- **Full-screen backdrop**: `rgba(0, 0, 0, 0.85)`
- **Modal container**: centered, max-width 700px, dark background `#1a1a2e`, rounded corners
- **Word display area**: three-column flexbox layout
  - Left column: right-aligned, fixed width, contains characters before ORP
  - Center column: the ORP letter, highlighted in **red `#E74C3C`**
  - Right column: left-aligned, fixed width, contains characters after ORP
- **Vertical focus line**: thin red line at center, extending above and below the word
- **Font**: monospace, ~40px for word display
- **Controls bar** below word display: prev, play/pause, next, speed controls, WPM display, time remaining
- **Progress bar**: full width, clickable to seek, `#E74C3C` fill color

### Colors
| Element | Color |
|---------|-------|
| Backdrop | `rgba(0, 0, 0, 0.85)` |
| Modal background | `#1a1a2e` |
| Text (non-ORP) | `#ffffff` |
| ORP letter | `#E74C3C` |
| Focus line | `#E74C3C` at 30% opacity |
| Controls text | `#a0a0a0` |
| Controls hover | `#ffffff` |
| Progress bar bg | `#333` |
| Progress bar fill | `#E74C3C` |

### Keyboard Shortcuts (while overlay is open)
| Key | Action |
|-----|--------|
| `Space` | Play / Pause toggle |
| `ArrowLeft` | Previous word (pause if playing) |
| `ArrowRight` | Next word (pause if playing) |
| `ArrowUp` | Increase WPM by 25 |
| `ArrowDown` | Decrease WPM by 25 |
| `Escape` | Close overlay |

### WPM Settings
- Range: 50 to 1000
- Step: 25
- Default: 300
- Persisted via `chrome.storage.local`

---

## Coding Standards

- `'use strict';` at the top of every JS file
- Use `const` by default, `let` only when reassignment is needed, never `var`
- JSDoc comments on all public functions
- Descriptive variable names (no single-letter names except loop counters)
- camelCase for variables/functions, UPPER_SNAKE_CASE for constants
- Wrap each module in an IIFE to avoid polluting global scope (except the intentional `window.*` exports)
- No external dependencies — everything is vanilla JS/CSS
- All CSS values use the design tokens defined in the UI Design Specs section above

---

## Documentation Requirements

All agents should document their key decisions. When making a non-obvious design choice:
1. Add a brief comment in the code explaining WHY (not what)
2. If it's a significant architectural decision, note it for the Reviewer to capture in ARCHITECTURE.md

The Reviewer agent is responsible for maintaining ARCHITECTURE.md with a running log of key design decisions, trade-offs considered, and rationale.
