# Agent Team Launch Prompt

> Copy-paste the prompt below into a fresh Claude Code terminal session after enabling agent teams.

## Setup (run once before launching Claude Code)

```bash
export CLAUDE_CODE_EXPERIMENTAL_AGENT_TEAMS=1
```

Or add to your shell profile (`~/.zshrc` or `~/.bashrc`):
```bash
export CLAUDE_CODE_EXPERIMENTAL_AGENT_TEAMS=1
```

Then launch Claude Code from the project directory:
```bash
cd ~/Desktop/projects/locked-in-reading
claude
```

---

## The Prompt

```
Create an agent team with 4 teammates to build the Locked In Reading Chrome extension.
Read CLAUDE.md for the full architecture, API contracts, coding standards, and testing standards.
Read docs/ARCHITECTURE.md for design decisions and rationale.

This project follows TDD. Read the "Development Philosophy" and "Testing Standards" sections in CLAUDE.md carefully — they define when to use strict TDD vs spikes.

Teammate assignments:

1. "Engine" teammate: Build src/rsvp-engine.js and tests/rsvp-engine.test.js. Follow STRICT TDD: write failing tests FIRST, then implement the minimum code to pass, then refactor. Implement all 5 functions on window.RSVPEngine: parseText, getORPIndex, splitWord, getWordDelay, formatTime. Follow the API contract in CLAUDE.md exactly. No DOM, no Chrome APIs. Run tests after each function to confirm green. ONLY touch src/rsvp-engine.js and tests/rsvp-engine.test.js. When done, notify the lead so Reviewer can check your work. NOTE: Wait for Integration teammate to set up package.json and vitest before writing tests.

2. "UI" teammate: Build src/rsvp-ui.js, src/rsvp-ui.css, and tests/rsvp-ui-logic.test.js. Use TDD for the state machine logic and calculations (play/pause transitions, word index bounds, WPM clamping, progress calculations). Use spikes for the Shadow DOM rendering and CSS — these are hard to test in isolation and should be verified manually. The UI consumes window.RSVPEngine during playback. Follow the UI Design Specs in CLAUDE.md for all colors, sizes, and layout. ONLY touch src/rsvp-ui.js, src/rsvp-ui.css, and tests/rsvp-ui-logic.test.js. When done, notify the lead so Reviewer can check your work. NOTE: Wait for Integration teammate to set up package.json and vitest before writing tests.

3. "Integration" teammate: Your FIRST task (before anything else) is to set up the test infrastructure: create package.json with vitest and happy-dom as dev dependencies, create vitest.config.js, create the tests/ directory, and run npm install. This unblocks Engine and UI teammates. THEN build manifest.json, src/background.js, and placeholder PNG icons (these have no dependencies). Build src/content.js and tests/integration.test.js AFTER Engine and UI teammates finish. ONLY touch package.json, vitest.config.js, manifest.json, src/background.js, src/content.js, icons/*, and tests/integration.test.js.

4. "Reviewer" teammate: You are the devil's advocate and quality gate. Do NOT write implementation code. Your job is to:
   - Wait for each teammate to finish their module
   - Review their code against the API contracts in CLAUDE.md
   - RUN THE TESTS (npx vitest run) and verify they all pass
   - Check for bugs, edge cases, inconsistencies between modules, and adherence to coding standards and SOLID principles
   - Verify the Engine handles: empty strings, strings with only whitespace, single words, heavy punctuation, unicode
   - Verify the UI handles: Escape while playing, rapid key presses, re-triggering while overlay is open, very long words, single-word input
   - Verify Integration wires everything correctly and the manifest is valid
   - Check that tests are meaningful (not just testing happy paths) and cover edge cases documented in CLAUDE.md Testing Standards
   - Report issues back to the lead with specific file:line references
   - After all reviews pass, update docs/ARCHITECTURE.md with any new design decisions that emerged during implementation
   - Write a brief README.md with: what the extension does, how to install it, how to use it, keyboard shortcuts, and how to run tests

Coordination rules:
- Integration teammate: Set up test infrastructure FIRST (package.json, vitest.config.js, npm install). This is the critical path — Engine and UI are blocked until this is done.
- Engine and UI teammates: Start writing tests as soon as Integration confirms vitest is set up. Work in parallel with each other.
- Reviewer teammate: Begin reviewing each module as it completes. Run tests as part of every review. Don't wait for all modules to finish.
- Every teammate must read CLAUDE.md before writing any code — especially the "Development Philosophy" and "Testing Standards" sections.
- Require plan approval for each teammate before they implement.
- If any teammate needs a change in a file they don't own, they must describe the change and coordinate through the lead — never edit another teammate's file.
- All tests must be green before a module is considered "done." If a teammate says they're done but tests fail, send them back.
```

---

## Alternative: Smaller Team (3 teammates, no reviewer)

If you want a leaner team to save tokens:

```
Create an agent team with 3 teammates to build the Locked In Reading Chrome extension.
Read CLAUDE.md for the full architecture, API contracts, and testing standards.
This project follows TDD — read the Development Philosophy section in CLAUDE.md.

Teammate assignments:
1. "Engine" teammate: Build src/rsvp-engine.js and tests/rsvp-engine.test.js using strict TDD (tests first). Implement parseText, getORPIndex, splitWord, getWordDelay, formatTime. No DOM, no Chrome APIs. Follow CLAUDE.md API contract exactly. Only touch src/rsvp-engine.js and tests/rsvp-engine.test.js. Wait for Integration to set up vitest first.

2. "UI" teammate: Build src/rsvp-ui.js, src/rsvp-ui.css, and tests/rsvp-ui-logic.test.js. TDD for state machine logic; spike for DOM rendering. Consumes window.RSVPEngine. Follow UI Design Specs in CLAUDE.md. Only touch src/rsvp-ui.js, src/rsvp-ui.css, and tests/rsvp-ui-logic.test.js. Wait for Integration to set up vitest first.

3. "Integration" teammate: FIRST set up test infrastructure (package.json with vitest + happy-dom, vitest.config.js, npm install). THEN build manifest.json, src/background.js, placeholder icons. Build src/content.js and tests/integration.test.js AFTER Engine and UI finish. Only touch package.json, vitest.config.js, manifest.json, src/background.js, src/content.js, icons/*, and tests/integration.test.js.

Require plan approval for each teammate before they implement.
All tests must be green before any module is considered done.
```

---

## Tips for Running the Team

- Use **Shift+Up/Down** to cycle between teammates and check on progress
- Use **Shift+Tab** to enable delegate mode (lead only orchestrates, doesn't code)
- If a teammate seems stuck, message them with specific guidance
- Watch for the critical path: Integration sets up vitest -> Engine & UI write tests -> Implementation -> Reviewer checks
- If a teammate says "done" but tests fail, send them back with the test output
- After all teammates finish, run `npx vitest run` one final time, then do a manual test: load the extension in Chrome and run through the checklist in docs/ARCHITECTURE.md
