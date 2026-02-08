'use strict';

(function () {
  const DEFAULT_WPM = 300;
  const STORAGE_KEY = 'rsvpSettings';
  const MESSAGE_ACTION = 'startRSVP';

  let currentWpm = DEFAULT_WPM;

  // Load saved settings on init
  chrome.storage.local.get(STORAGE_KEY, (result) => {
    if (result[STORAGE_KEY] && result[STORAGE_KEY].wpm) {
      currentWpm = result[STORAGE_KEY].wpm;
    }
  });

  /**
   * Persist RSVP settings to chrome.storage.local.
   * Called by RSVPUI when user changes WPM.
   * @param {{ wpm: number }} settings
   */
  window.saveRSVPSettings = function (settings) {
    chrome.storage.local.set({ [STORAGE_KEY]: settings });
    if (settings.wpm) {
      currentWpm = settings.wpm;
    }
  };

  chrome.runtime.onMessage.addListener((message) => {
    if (message.action !== MESSAGE_ACTION) return;
    if (!message.text) return;
    if (window.RSVPUI.isOpen()) return;

    const words = window.RSVPEngine.parseText(message.text);
    if (words.length === 0) return;

    window.RSVPUI.show(words, { wpm: currentWpm });
  });
})();
