# Locked In Reading

A Chrome extension for speed reading using RSVP (Rapid Serial Visual Presentation) with ORP (Optimal Recognition Point) highlighting.

Select any text on a webpage, trigger the extension, and read the text one word at a time in a fullscreen overlay. Each word's optimal fixation character is highlighted in red and pinned to the center of the display, eliminating eye movement and enabling reading speeds of 300-1000+ WPM.

## Features

- RSVP word-by-word display with adjustable speed (50-1000 WPM)
- ORP highlighting pins the optimal fixation point to screen center
- Punctuation-aware timing (longer pauses at sentence boundaries and commas)
- Full keyboard control for playback, navigation, and speed adjustment
- Clickable progress bar for seeking
- WPM preference persisted across sessions
- Shadow DOM isolation prevents style conflicts with host pages

## Installation

1. Clone or download this repository
2. Open Chrome and navigate to `chrome://extensions/`
3. Enable **Developer mode** (toggle in the top right)
4. Click **Load unpacked** and select the `locked-in-reading` folder
5. The extension icon will appear in your toolbar

## Usage

1. Select text on any webpage
2. Trigger the reader using one of:
   - **Right-click** the selection and choose **"Read with Locked In Reading"**
   - Press **Alt+R** (keyboard shortcut)
3. The RSVP overlay appears, paused on the first word
4. Press **Space** to start reading

## Keyboard Shortcuts

| Key | Action |
|-----|--------|
| `Space` | Play / Pause |
| `ArrowLeft` | Previous word |
| `ArrowRight` | Next word |
| `ArrowUp` | Increase speed (+25 WPM) |
| `ArrowDown` | Decrease speed (-25 WPM) |
| `Escape` | Close overlay |

## Running Tests

This project uses [vitest](https://vitest.dev/) for testing. Tests are a dev dependency and are not shipped with the extension.

```bash
# Install dev dependencies
npm install

# Run all tests
npm test

# Run tests in watch mode
npm run test:watch

# Run a specific test file
npx vitest run tests/rsvp-engine.test.js
npx vitest run tests/rsvp-ui-logic.test.js
npx vitest run tests/integration.test.js
```

### Test Suite

| File | What it tests | Count |
|------|--------------|-------|
| `tests/rsvp-engine.test.js` | Text parsing, ORP calculation, word splitting, timing, time formatting | 50 |
| `tests/rsvp-ui-logic.test.js` | Playback state machine, word navigation, WPM clamping, progress calculation | 29 |
| `tests/integration.test.js` | Message handling, settings persistence, edge cases | 7 |

## Project Structure

```
locked-in-reading/
├── manifest.json             # Chrome Extension Manifest V3
├── package.json              # Dev dependencies (vitest, happy-dom)
├── vitest.config.js          # Test runner configuration
├── icons/
│   ├── icon16.png
│   ├── icon48.png
│   └── icon128.png
├── src/
│   ├── background.js         # Service worker: context menu, keyboard command
│   ├── content.js            # Content script: message listener, settings persistence
│   ├── rsvp-engine.js        # Pure logic: text parsing, ORP, word timing
│   └── rsvp-ui.js            # Shadow DOM overlay: rendering, controls, playback
└── tests/
    ├── rsvp-engine.test.js   # Engine unit tests
    ├── rsvp-ui-logic.test.js # UI state machine tests
    └── integration.test.js   # Content script integration tests
```

## Tech Stack

- Vanilla JavaScript and CSS (no frameworks, no build tools)
- Chrome Extension Manifest V3
- Shadow DOM (closed) for UI isolation
- vitest + happy-dom for testing (dev only)
