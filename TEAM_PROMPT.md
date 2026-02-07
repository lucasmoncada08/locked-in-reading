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
Read CLAUDE.md for the full architecture, API contracts, and coding standards.
Read ARCHITECTURE.md for design decisions and rationale.

Teammate assignments:

1. "Engine" teammate: Build src/rsvp-engine.js — the pure logic module with zero DOM or Chrome API dependencies. Implement all 5 functions on window.RSVPEngine: parseText, getORPIndex, splitWord, getWordDelay, formatTime. Follow the API contract in CLAUDE.md exactly. ONLY touch src/rsvp-engine.js. When done, notify the lead so Reviewer can check your work.

2. "UI" teammate: Build src/rsvp-ui.js and src/rsvp-ui.css — the Shadow DOM overlay with three-column ORP word display, playback controls, progress bar with click-to-seek, keyboard shortcuts, and the setTimeout-based playback state machine. It consumes window.RSVPEngine during playback. Follow the UI Design Specs in CLAUDE.md for all colors, sizes, and layout. ONLY touch src/rsvp-ui.js and src/rsvp-ui.css. When done, notify the lead so Reviewer can check your work.

3. "Integration" teammate: Build manifest.json, src/background.js, and src/content.js. Create placeholder PNG icons (simple colored squares are fine). Start immediately with manifest.json and background.js — these have no dependencies on other teammates. Build content.js AFTER Engine and UI teammates finish, since it wires them together. ONLY touch manifest.json, src/background.js, src/content.js, and icons/. When done, notify the lead so Reviewer can check your work.

4. "Reviewer" teammate: You are the devil's advocate and quality gate. Do NOT write implementation code. Your job is to:
   - Wait for each teammate to finish their module
   - Review their code against the API contracts in CLAUDE.md
   - Check for bugs, edge cases, inconsistencies between modules, and adherence to coding standards
   - Verify the Engine handles: empty strings, strings with only whitespace, single words, heavy punctuation, unicode
   - Verify the UI handles: Escape while playing, rapid key presses, re-triggering while overlay is open, very long words, single-word input
   - Verify Integration wires everything correctly and the manifest is valid
   - Report issues back to the lead with specific file:line references
   - After all reviews pass, update ARCHITECTURE.md with any new design decisions that emerged during implementation
   - Write a brief README.md with: what the extension does, how to install it, how to use it, keyboard shortcuts

Coordination rules:
- Engine and UI teammates: START IMMEDIATELY in parallel. No dependencies on each other.
- Integration teammate: Start manifest.json and background.js immediately. Wait for Engine and UI to finish before building content.js.
- Reviewer teammate: Begin reviewing each module as it completes. Don't wait for all to finish.
- Every teammate must read CLAUDE.md before writing any code.
- Require plan approval for each teammate before they implement.
- If any teammate needs a change in a file they don't own, they must describe the change and coordinate through the lead — never edit another teammate's file.
```

---

## Alternative: Smaller Team (3 teammates, no reviewer)

If you want a leaner team to save tokens:

```
Create an agent team with 3 teammates to build the Locked In Reading Chrome extension.
Read CLAUDE.md for the full architecture and API contracts.

Teammate assignments:
1. "Engine" teammate: Build src/rsvp-engine.js — pure logic module. Implement parseText, getORPIndex, splitWord, getWordDelay, formatTime. No DOM, no Chrome APIs. Follow CLAUDE.md API contract exactly. Only touch src/rsvp-engine.js.

2. "UI" teammate: Build src/rsvp-ui.js and src/rsvp-ui.css — Shadow DOM overlay with word display, controls, keyboard shortcuts, and playback state machine. Consumes window.RSVPEngine. Follow UI Design Specs in CLAUDE.md. Only touch src/rsvp-ui.js and src/rsvp-ui.css.

3. "Integration" teammate: Build manifest.json, src/background.js, src/content.js, and placeholder icons. Start with manifest.json and background.js immediately. Build content.js AFTER Engine and UI finish. Only touch manifest.json, src/background.js, src/content.js, and icons/.

Require plan approval for each teammate before they implement.
```

---

## Tips for Running the Team

- Use **Shift+Up/Down** to cycle between teammates and check on progress
- Use **Shift+Tab** to enable delegate mode (lead only orchestrates, doesn't code)
- If a teammate seems stuck, message them with specific guidance
- After all teammates finish, do a manual test: load the extension in Chrome and run through the checklist in ARCHITECTURE.md
