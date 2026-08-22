# E2E Testing Strategy for Chrome Extension UI

> This document captures visual bugs found through manual testing, why they can't be caught by unit tests, and a concrete strategy for automated e2e testing.

## Why E2E Testing Matters Here

The RSVP overlay renders inside a **closed Shadow DOM** on arbitrary web pages at 40px monospace. The layout depends on CSS flexbox behavior, `overflow: hidden` clipping direction, `white-space` handling, and the interplay between fixed-width containers and variable-length text. None of these rendering behaviors are observable in happy-dom or jsdom — they require a real browser engine.

Every visual bug found so far was a **CSS layout issue** that passed all unit tests.

## Visual Bugs Found Through Manual Testing

### Bug 1: Flanker words too far apart
- **Symptom**: Huge gap between the flanker (context) word and the focus word
- **Root cause**: Flanker spans were separate flex items outside the 280px before/after containers. Each was its own flex child with padding, creating a large visual gap.
- **Fix**: Nest flanker spans inside the before/after containers so they share the same space and flow naturally with single-space separation.
- **Test scenario**: Any word with a flanker — verify spacing looks like a normal sentence.

### Bug 2: Text wrapping / vertical overlap
- **Symptom**: Long flanker words caused text to wrap inside the container, stacking words vertically on top of each other
- **Root cause**: Missing `white-space: nowrap`/`pre` on the before/after containers. Long text wrapped to a second line within the 80px-tall display area.
- **Fix**: Add `white-space: pre` to prevent wrapping; `overflow: hidden` clips instead.
- **Test scenario**: Long flanker word (12+ chars like "maliciously.") + focus word — verify single-line rendering, no vertical stacking.

### Bug 3: Space collapsing between flanker and focus word
- **Symptom**: "lyingto" rendered instead of "lying to"
- **Root cause**: CSS collapses trailing whitespace at the end of inline elements by default. The space character between the flanker span and the focus word text node was removed by the browser.
- **Fix**: `white-space: pre` preserves all space characters.
- **Test scenario**: Short focus word with flankers (e.g., "lying" + "to" + "you.") — verify space between each word.

### Bug 4: Focus word text clipped, flanker visible
- **Symptom**: "maliciously." (flanker) fully visible, but "Th" (start of focus word "They're") clipped/invisible
- **Root cause**: In LTR text flow, content overflows to the right regardless of `text-align: right`. The before container (280px, right-aligned) held both flanker + focus text. When combined width exceeded 280px, the **right side** (focus word) was clipped by `overflow: hidden`.
- **Fix**: Make before/after containers into inner flex layouts. Focus word text gets `flex-shrink: 0` (never clipped). Flanker text gets `flex-shrink: 1` + `overflow: hidden` (gracefully clips from the outer edge).
- **Test scenario**: Long flanker ("maliciously.") + short focus word before-text ("Th") — verify focus word is fully visible, flanker clips if needed.

## Key Insight

All four bugs share a pattern: **the unit tests and DOM structure were correct, but CSS rendering behaved differently than expected**. DOM snapshot testing would not have caught any of these — you need actual pixel rendering.

## E2E Testing Approaches

### 1. Playwright with Screenshot Comparison (Recommended)

Playwright supports Chrome extension loading via persistent contexts and has built-in visual comparison.

**Setup:**
```js
const { chromium } = require('playwright');

const context = await chromium.launchPersistentContext('/tmp/test-profile', {
  headless: false, // Required for extensions
  args: [
    '--load-extension=/path/to/locked-in-reading',
    '--disable-extensions-except=/path/to/locked-in-reading'
  ]
});
```

**Shadow DOM access**: The overlay uses closed Shadow DOM, which blocks `querySelector` from the outside. Options:
- **Screenshot comparison** (sidesteps DOM access entirely — compare pixels)
- **Test-only open mode**: Use `mode: 'open'` when a test flag is set, e.g. `hostElement.attachShadow({ mode: window.__RSVP_TEST_MODE ? 'open' : 'closed' })`
- **CDP access**: Use `page.evaluate` with Chrome DevTools Protocol to pierce closed shadow roots

**Example test:**
```js
test('flanker words render with correct spacing', async ({ page }) => {
  await page.goto('https://example.com');

  // Inject test text and trigger RSVP
  await page.evaluate(() => {
    const words = window.RSVPEngine.parseText('The quick brown fox jumps over.');
    window.RSVPUI.show(words, { wpm: 300 });
  });

  // Navigate to a word with long flankers
  await page.keyboard.press('ArrowRight'); // advance a few words
  await page.keyboard.press('ArrowRight');

  await expect(page).toHaveScreenshot('flanker-spacing.png');
});
```

**Pros:**
- Catches all CSS layout bugs (the exact class of bugs we've hit)
- `toHaveScreenshot()` handles pixel diffing with configurable thresholds
- Tests run in a real Chrome instance with the real extension loaded
- Can test keyboard interactions, playback, sentence navigation

**Cons:**
- Requires headful Chrome (no headless for extensions)
- Screenshot baselines need updating when intentional visual changes are made
- Slower than unit tests (~2-5s per test)

### 2. Puppeteer + CDP

Similar to Playwright but with direct Chrome DevTools Protocol access.

**Shadow DOM piercing via CDP:**
```js
// Get shadow root even when closed
const shadowRoot = await page.evaluateHandle(() => {
  const host = document.querySelector('#rsvp-host');
  return host.shadowRoot; // null for closed, but CDP can bypass
});
```

CDP can access closed shadow roots via `DOM.describeNode` and `DOM.resolveNode`, but this is fragile and version-dependent.

**Better approach with Puppeteer**: Use `page.screenshot({ clip: { x, y, width, height } })` to capture just the overlay region, then compare with a baseline image using a library like `pixelmatch`.

### 3. DOM Snapshot Testing (Lightweight Alternative)

Export the Shadow DOM's structure at key states and compare against stored snapshots.

**Implementation:**
```js
// Add to rsvp-ui.js (test builds only)
if (window.__RSVP_TEST_MODE) {
  window.RSVPUI.getSnapshot = () => shadowRoot.innerHTML;
}
```

```js
// In vitest
it('renders focus word with flankers', () => {
  window.__RSVP_TEST_MODE = true;
  const words = RSVPEngine.parseText('The quick brown fox.');
  RSVPUI.show(words, { wpm: 300 });
  expect(RSVPUI.getSnapshot()).toMatchSnapshot();
});
```

**Pros:** Fast, runs in vitest, catches structural regressions (missing elements, wrong nesting)
**Cons:** Does NOT catch CSS layout bugs (the exact bugs we've been hitting). A snapshot can show the correct DOM structure while the visual output is completely broken.

### 4. Manual Test Checklist (Current Approach)

Structured manual testing with specific text samples that exercise known edge cases.

**Test samples:**
| Sample Text | What It Tests |
|-------------|---------------|
| "Not maliciously. They're just not equipped." | Long flanker + short focus word clipping |
| "slapping OpenTelemetry or Datadog" | Very long focus word (14 chars) with flankers |
| "lying to you. Not maliciously." | Short focus word spacing with flankers |
| "Really? Yes! Ok." | Sentence navigation with mixed punctuation |
| "Hello" (single word) | Empty flankers at boundaries |
| "a b c d e f g h i j" (many short words) | Rapid flanker changes during playback |

## Recommended Path Forward

| Phase | Approach | Effort | Value |
|-------|----------|--------|-------|
| **Now** | Manual checklist with the test samples above | Low | Catches known patterns |
| **Soon** | Playwright persistent context + screenshot tests for ~5 critical scenarios | Medium | Catches CSS regressions automatically |
| **Later** | Extract Playwright + extension harness into reusable package | High | Reusable across multiple Chrome extensions |

The **Playwright screenshot approach** is highest-value because every bug found so far was a rendering issue that only pixel comparison would catch. DOM-level testing (snapshots, querySelector assertions) would have missed all of them.

## CI Considerations

- Extension e2e tests require **headful Chrome** (extensions don't load in headless mode)
- Use `xvfb-run` on Linux CI (GitHub Actions: `xvfb-run npx playwright test`)
- Screenshot baselines are OS/resolution-dependent — use Docker or a consistent CI image
- Keep e2e tests in a separate test command (`npm run test:e2e`) from unit tests (`npm test`)
- Consider running e2e only on PRs that touch `src/rsvp-ui.js` or CSS-related code

---

*Update this document as new visual bugs are discovered or testing infrastructure is built.*
