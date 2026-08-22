# Locked In Reading — Architecture & Design Decisions

> This document captures key architectural decisions, trade-offs, and rationale.
> Maintained by the Reviewer agent. Updated as the project evolves.

## What This Extension Does

Locked In Reading is a Chrome extension for **RSVP (Rapid Serial Visual Presentation)** reading. Users select text on any webpage, trigger the extension, and read the text one word at a time in a centered overlay. The key innovation is **ORP (Optimal Recognition Point)** highlighting — each word's optimal fixation character is highlighted in red and pinned to the exact center of the display, eliminating saccadic eye movement.

## Why These Technologies

### Vanilla JS/CSS (No Frameworks)
- Chrome extensions load files directly — no build step means faster development and simpler debugging
- The extension is small enough (~5 files) that a framework would add unnecessary weight
- Shadow DOM provides the component isolation that frameworks typically offer

### Shadow DOM (Closed)
- **Problem**: The overlay renders on arbitrary web pages with arbitrary CSS. Without isolation, host page styles bleed into the overlay (e.g., `* { box-sizing: border-box }`, custom font overrides, aggressive resets).
- **Solution**: Closed Shadow DOM creates a style boundary. No CSS leaks in or out.
- **Trade-off**: Closed mode means the host page can't inspect or style the overlay. This is intentional — we want full isolation.

### Globals Pattern (`window.RSVPEngine`, `window.RSVPUI`)
- **Problem**: Manifest V3 content scripts don't support `import`/`export` between files. Each file in `content_scripts.js` runs in the same context but can't use ES modules.
- **Solution**: Each module attaches itself to `window`. The manifest `js` array controls load order: engine first, then UI, then content.js (the orchestrator).
- **Alternative considered**: Bundling with a build tool. Rejected because it adds complexity for a small project.

### chrome.storage.local (Not sync)
- `storage.local` is simpler and doesn't require the `storage` permission to sync across devices
- WPM preference is the only persisted setting — not worth the complexity of sync

## Key Design Decisions

### ORP Calculation
The ORP index determines which character in a word the eye should fixate on. Based on research into optimal fixation points:
- Very short words (1-3 chars): fixate on the first character (index 0)
- Short words (4-5 chars): fixate on the second character (index 1)
- Medium words (6-9 chars): fixate on the third character (index 2)
- Long words (10+ chars): fixate on the fourth character (index 3)

Leading punctuation (quotes, brackets, etc.) shifts the index forward so the fixation lands on an actual letter.

### Three-Column Word Display
The ORP letter must stay pinned to the exact center of the display regardless of word length. This is achieved with a three-column flexbox:
- Left column (fixed width, right-aligned): characters before ORP
- Center column (fixed position): the ORP character in red
- Right column (fixed width, left-aligned): characters after ORP

This means the user's eye never moves — only the content around the fixation point changes.

### Word Timing / Delay Multipliers
Not all words should display for the same duration:
- **Sentence endings** (.!?) get 1.5x base delay — gives the brain time to process a complete thought
- **Clause boundaries** (,;:) get 1.2x — natural pause points
- **Long words** (8+ chars) get 1.2x — more visual information to process
- Long word bonus stacks with punctuation bonus (e.g., a long word ending a sentence gets 1.5x * 1.2x = 1.8x)

### Playback State Machine
The overlay uses a `setTimeout`-based loop rather than `setInterval`:
- Each word can have a different delay (punctuation-aware timing)
- `setTimeout` prevents drift — each new timeout is set after the current word renders
- State: `playing` / `paused`. Skip forward/back always pauses first.

### PlaybackState Factory Pattern
The UI logic is separated from DOM rendering using a `createPlaybackState(words, settings)` factory function. This returns a closure-based state object with methods like `togglePlayPause()`, `nextWord()`, `prevWord()`, `increaseWPM()`, `seekTo()`, etc. The factory is pure logic with no DOM dependencies, making it fully testable with vitest in a Node/happy-dom environment. The factory is exported as `window._createPlaybackState` for test access.

### Embedded CSS (No Separate CSS File)
The overlay styles are embedded directly in `rsvp-ui.js` via a `getEmbeddedCSS()` function rather than loaded from a separate CSS file. This avoids the complexity of fetching a CSS file into a closed Shadow DOM (which would require `chrome.runtime.getURL()` + `fetch()` or a `<link>` tag that may not resolve correctly in all contexts). The trade-off is that CSS lives inside a JS string, but since the styles are tightly coupled to the Shadow DOM structure and unlikely to change independently, this is acceptable.

### ORP Brackets as Data-Driven Array
The ORP index calculation uses a sorted array of `{ maxLength, index }` brackets (`ORP_BRACKETS`) rather than an if/else chain. This follows the Open/Closed principle — new word-length brackets can be added by inserting an entry into the array without modifying the loop logic in `getORPIndex()`.

### Punctuation Detection with Unicode-Aware Regex
The engine uses `\p{L}` and `\p{N}` Unicode property escapes to identify leading/trailing punctuation. This ensures correct behavior with non-ASCII text (accented characters, CJK, etc.) rather than relying on ASCII-only character classes.

## Development Approach

### TDD with Tiered Testing

The project follows Test-Driven Development where it provides high value, and uses spikes where TDD would create more friction than benefit.

**Tiered testing strategy:**

| Tier | What | Tool | Approach |
|------|------|------|----------|
| Unit tests | `rsvp-engine.js` — all 5 functions | vitest (Node) | Strict TDD: tests first |
| Unit tests | `rsvp-ui.js` — state machine, calculations | vitest + happy-dom | TDD for logic; spike for DOM |
| Integration | Message flow with mocked Chrome APIs | vitest with mocks | Written after modules exist |
| E2E | Full extension in Chrome | Manual checklist | Automated e2e is a separate project |

**Why not Puppeteer/Playwright e2e in this project:**
- Closed Shadow DOM blocks external element queries — would need test hooks that weaken isolation
- Context menu testing has poor Puppeteer support — requires CDP workarounds
- MV3 service workers need headful mode — fragile in CI
- The test infrastructure would take longer to build than the extension itself
- A reusable Chrome extension e2e test kit is planned as a separate project

**Why vitest:**
- Zero-config for simple projects
- Native ESM support
- Fast (Vite-powered)
- `happy-dom` integration for lightweight DOM testing without a full browser
- Compatible with the project's "no heavy tooling" philosophy — it's a single dev dependency

### Clean Code & SOLID

The codebase follows SOLID principles adapted for a small vanilla JS project:
- **S**: Each file has one responsibility (engine=logic, UI=rendering, content=wiring, background=triggers)
- **O**: Delay multiplier rules are data-driven so new rules can be added without modifying calculation logic
- **D**: UI depends on the RSVPEngine *contract* (documented in CLAUDE.md), not its implementation

## Decision Log

| Date | Decision | Rationale |
|------|----------|-----------|
| Day 1 | Use Shadow DOM (closed) for overlay | Full style isolation from host pages |
| Day 1 | Use globals pattern instead of ES modules | MV3 content scripts don't support inter-file imports |
| Day 1 | Three-column layout for word display | Pins ORP to center regardless of word length |
| Day 1 | setTimeout loop (not setInterval) | Supports variable per-word timing |
| Day 1 | Store WPM in chrome.storage.local | Simple persistence, no sync needed for single setting |
| Day 1 | TDD for engine, tiered testing for rest | Pure logic has best ROI for TDD; DOM/extension API testing has diminishing returns |
| Day 1 | vitest (not Jest) for test runner | Zero-config, fast, native ESM, lightweight |
| Day 1 | No e2e automation in this project | Closed Shadow DOM + extension APIs make it a separate infrastructure project |
| Day 1 | Separate e2e test kit project planned | Reusable across multiple Chrome extensions (this project + Vimium C fork) |
| Day 2 | PlaybackState factory pattern for UI logic | Separates testable state logic from DOM rendering; enables TDD for playback behavior |
| Day 2 | Embed CSS in JS via `getEmbeddedCSS()` | Avoids fetch/link complexity in closed Shadow DOM; removed separate `rsvp-ui.css` file |
| Day 2 | ORP brackets as data-driven array | Follows Open/Closed principle; new length brackets added without modifying loop logic |
| Day 2 | Unicode-aware punctuation regex (`\p{L}`, `\p{N}`) | Correct ORP calculation for non-ASCII text (accented chars, CJK, etc.) |
| Day 2 | Export `_createPlaybackState` for testing | Enables unit testing of UI state machine without DOM; underscore signals internal use |
| Day 3 | Flanker words as inner flex children of before/after | Focus word text gets `flex-shrink: 0` (never clipped), flanker gets `flex-shrink: 1` (clips gracefully when space is tight) |
| Day 3 | Sentence navigation with Alt+j/k | Avoids conflict with vim extensions; scans for `.!?` word endings to find sentence boundaries |
| Day 3 | Key action indicator with CSS opacity transition | Low-cost visual feedback for arrow/sentence keys; 400ms fade avoids distraction during fast reading |

---

*See [docs/E2E_TESTING.md](E2E_TESTING.md) for the e2e testing strategy, known visual bugs, and recommended tooling.*

*This document should be updated whenever a significant design decision is made or changed.*
