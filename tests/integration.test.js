'use strict';

import { describe, it, expect, vi, beforeEach } from 'vitest';

function setupChromeMocks() {
  const onMessageListeners = [];
  const storageData = {};

  globalThis.chrome = {
    runtime: {
      onMessage: {
        addListener(fn) {
          onMessageListeners.push(fn);
        }
      }
    },
    storage: {
      local: {
        get: vi.fn((key, cb) => {
          cb(storageData);
        }),
        set: vi.fn((data) => {
          Object.assign(storageData, data);
        })
      }
    }
  };

  return { onMessageListeners, storageData };
}

function setupModuleMocks() {
  globalThis.window.RSVPEngine = {
    parseText: vi.fn((text) => text.split(/\s+/).filter(Boolean))
  };

  globalThis.window.RSVPUI = {
    show: vi.fn(),
    close: vi.fn(),
    isOpen: vi.fn(() => false)
  };
}

async function loadContentScript() {
  await import('../src/content.js');
}

describe('content.js', () => {
  let mocks;

  beforeEach(async () => {
    vi.resetModules();
    mocks = setupChromeMocks();
    setupModuleMocks();
    await loadContentScript();
  });

  describe('message handling', () => {
    it('triggers parseText and show for startRSVP message', () => {
      const listener = mocks.onMessageListeners[0];
      listener({ action: 'startRSVP', text: 'hello world' });

      expect(window.RSVPEngine.parseText).toHaveBeenCalledWith('hello world');
      expect(window.RSVPUI.show).toHaveBeenCalledWith(
        ['hello', 'world'],
        { wpm: 300 }
      );
    });

    it('ignores messages with wrong action', () => {
      const listener = mocks.onMessageListeners[0];
      listener({ action: 'wrongAction', text: 'hello' });

      expect(window.RSVPEngine.parseText).not.toHaveBeenCalled();
      expect(window.RSVPUI.show).not.toHaveBeenCalled();
    });

    it('ignores messages with empty text', () => {
      const listener = mocks.onMessageListeners[0];
      listener({ action: 'startRSVP', text: '' });

      expect(window.RSVPUI.show).not.toHaveBeenCalled();
    });

    it('does not open overlay if already open', () => {
      window.RSVPUI.isOpen.mockReturnValue(true);
      const listener = mocks.onMessageListeners[0];
      listener({ action: 'startRSVP', text: 'hello world' });

      expect(window.RSVPUI.show).not.toHaveBeenCalled();
    });

    it('does not open overlay for whitespace-only text', () => {
      window.RSVPEngine.parseText.mockReturnValue([]);
      const listener = mocks.onMessageListeners[0];
      listener({ action: 'startRSVP', text: '   ' });

      expect(window.RSVPUI.show).not.toHaveBeenCalled();
    });
  });

  describe('settings persistence', () => {
    it('saves settings to chrome.storage.local', () => {
      window.saveRSVPSettings({ wpm: 400 });

      expect(chrome.storage.local.set).toHaveBeenCalledWith({
        rsvpSettings: { wpm: 400 }
      });
    });

    it('uses saved WPM for subsequent show calls', () => {
      window.saveRSVPSettings({ wpm: 500 });

      const listener = mocks.onMessageListeners[0];
      listener({ action: 'startRSVP', text: 'hello' });

      expect(window.RSVPUI.show).toHaveBeenCalledWith(
        ['hello'],
        { wpm: 500 }
      );
    });
  });
});
