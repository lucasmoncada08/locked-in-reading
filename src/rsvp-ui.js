'use strict';

(function () {
  const WPM_MIN = 50;
  const WPM_MAX = 1000;
  const WPM_STEP = 25;
  const WPM_DEFAULT = 300;

  // --- PlaybackState: pure logic, no DOM ---

  /**
   * Create a playback state object for managing RSVP word progression.
   * @param {string[]} words - Array of words to display
   * @param {{ wpm?: number }} settings - Initial settings
   * @returns {object} State object with methods
   */
  function createPlaybackState(words, settings) {
    let currentIndex = 0;
    let playing = false;
    let wpm = clampWPM(settings.wpm || WPM_DEFAULT);

    function clampWPM(value) {
      return Math.max(WPM_MIN, Math.min(WPM_MAX, value));
    }

    function clampIndex(value) {
      const lastIndex = Math.max(0, words.length - 1);
      return Math.max(0, Math.min(lastIndex, value));
    }

    return {
      togglePlayPause() {
        playing = !playing;
      },

      nextWord() {
        playing = false;
        currentIndex = clampIndex(currentIndex + 1);
      },

      prevWord() {
        playing = false;
        currentIndex = clampIndex(currentIndex - 1);
      },

      increaseWPM() {
        wpm = clampWPM(wpm + WPM_STEP);
      },

      decreaseWPM() {
        wpm = clampWPM(wpm - WPM_STEP);
      },

      seekTo(index) {
        playing = false;
        currentIndex = clampIndex(index);
      },

      /**
       * Advance to next word during playback (does not pause).
       * @returns {boolean} true if advanced, false if at end
       */
      advance() {
        if (currentIndex >= words.length - 1) {
          playing = false;
          return false;
        }
        currentIndex++;
        return true;
      },

      getProgress() {
        if (words.length <= 1) return 100;
        return (currentIndex / (words.length - 1)) * 100;
      },

      getCurrentIndex() {
        return currentIndex;
      },

      getWPM() {
        return wpm;
      },

      isPlaying() {
        return playing;
      },

      getWordCount() {
        return words.length;
      },

      getWord(index) {
        return words[index];
      }
    };
  }

  // --- DOM / Shadow DOM rendering (spike — not TDD'd) ---

  let hostElement = null;
  let shadowRoot = null;
  let playbackState = null;
  let playbackTimer = null;
  let keyboardHandler = null;

  // DOM element references within the shadow root
  let wordBeforeEl = null;
  let wordOrpEl = null;
  let wordAfterEl = null;
  let playPauseBtn = null;
  let wpmDisplay = null;
  let timeDisplay = null;
  let progressFill = null;
  let progressBar = null;

  function renderCurrentWord() {
    if (!playbackState || !wordBeforeEl) return;

    const index = playbackState.getCurrentIndex();
    const word = playbackState.getWord(index);
    const parts = window.RSVPEngine.splitWord(word);

    wordBeforeEl.textContent = parts.before;
    wordOrpEl.textContent = parts.orp;
    wordAfterEl.textContent = parts.after;

    const progress = playbackState.getProgress();
    progressFill.style.width = progress + '%';

    const wordsRemaining = playbackState.getWordCount() - index - 1;
    timeDisplay.textContent = window.RSVPEngine.formatTime(wordsRemaining, playbackState.getWPM());

    wpmDisplay.textContent = playbackState.getWPM() + ' WPM';

    updatePlayPauseButton();
  }

  function updatePlayPauseButton() {
    if (!playPauseBtn || !playbackState) return;
    playPauseBtn.textContent = playbackState.isPlaying() ? '\u23F8' : '\u25B6';
  }

  function scheduleNextWord() {
    clearTimeout(playbackTimer);

    if (!playbackState || !playbackState.isPlaying()) return;

    const index = playbackState.getCurrentIndex();
    const word = playbackState.getWord(index);
    const delay = window.RSVPEngine.getWordDelay(word, playbackState.getWPM());

    playbackTimer = setTimeout(() => {
      if (!playbackState || !playbackState.isPlaying()) return;

      const advanced = playbackState.advance();
      renderCurrentWord();

      if (advanced) {
        scheduleNextWord();
      }
    }, delay);
  }

  function startPlayback() {
    renderCurrentWord();
    scheduleNextWord();
  }

  function stopPlayback() {
    clearTimeout(playbackTimer);
    renderCurrentWord();
  }

  function handleTogglePlayPause() {
    playbackState.togglePlayPause();
    if (playbackState.isPlaying()) {
      startPlayback();
    } else {
      stopPlayback();
    }
  }

  function handleNextWord() {
    playbackState.nextWord();
    stopPlayback();
  }

  function handlePrevWord() {
    playbackState.prevWord();
    stopPlayback();
  }

  function handleIncreaseWPM() {
    playbackState.increaseWPM();
    if (playbackState.isPlaying()) {
      clearTimeout(playbackTimer);
      scheduleNextWord();
    }
    renderCurrentWord();
    if (window.saveRSVPSettings) {
      window.saveRSVPSettings({ wpm: playbackState.getWPM() });
    }
  }

  function handleDecreaseWPM() {
    playbackState.decreaseWPM();
    if (playbackState.isPlaying()) {
      clearTimeout(playbackTimer);
      scheduleNextWord();
    }
    renderCurrentWord();
    if (window.saveRSVPSettings) {
      window.saveRSVPSettings({ wpm: playbackState.getWPM() });
    }
  }

  function handleProgressClick(event) {
    const rect = progressBar.getBoundingClientRect();
    const fraction = (event.clientX - rect.left) / rect.width;
    const targetIndex = Math.round(fraction * (playbackState.getWordCount() - 1));
    playbackState.seekTo(targetIndex);
    stopPlayback();
  }

  function buildOverlayDOM() {
    hostElement = document.createElement('div');
    hostElement.id = 'rsvp-host';
    shadowRoot = hostElement.attachShadow({ mode: 'closed' });

    // Load CSS
    const style = document.createElement('style');
    style.textContent = getEmbeddedCSS();
    shadowRoot.appendChild(style);

    // Backdrop
    const backdrop = document.createElement('div');
    backdrop.className = 'rsvp-backdrop';

    // Modal
    const modal = document.createElement('div');
    modal.className = 'rsvp-modal';

    // Focus line
    const focusLine = document.createElement('div');
    focusLine.className = 'rsvp-focus-line';

    // Word display area
    const wordDisplay = document.createElement('div');
    wordDisplay.className = 'rsvp-word-display';

    wordBeforeEl = document.createElement('span');
    wordBeforeEl.className = 'rsvp-word-before';

    wordOrpEl = document.createElement('span');
    wordOrpEl.className = 'rsvp-word-orp';

    wordAfterEl = document.createElement('span');
    wordAfterEl.className = 'rsvp-word-after';

    wordDisplay.appendChild(wordBeforeEl);
    wordDisplay.appendChild(wordOrpEl);
    wordDisplay.appendChild(wordAfterEl);

    // Controls bar
    const controls = document.createElement('div');
    controls.className = 'rsvp-controls';

    const prevBtn = document.createElement('button');
    prevBtn.className = 'rsvp-btn';
    prevBtn.textContent = '\u23EE';
    prevBtn.addEventListener('click', handlePrevWord);

    playPauseBtn = document.createElement('button');
    playPauseBtn.className = 'rsvp-btn rsvp-btn-play';
    playPauseBtn.textContent = '\u25B6';
    playPauseBtn.addEventListener('click', handleTogglePlayPause);

    const nextBtn = document.createElement('button');
    nextBtn.className = 'rsvp-btn';
    nextBtn.textContent = '\u23ED';
    nextBtn.addEventListener('click', handleNextWord);

    const speedDown = document.createElement('button');
    speedDown.className = 'rsvp-btn';
    speedDown.textContent = '\u2212';
    speedDown.addEventListener('click', handleDecreaseWPM);

    wpmDisplay = document.createElement('span');
    wpmDisplay.className = 'rsvp-wpm-display';

    const speedUp = document.createElement('button');
    speedUp.className = 'rsvp-btn';
    speedUp.textContent = '+';
    speedUp.addEventListener('click', handleIncreaseWPM);

    timeDisplay = document.createElement('span');
    timeDisplay.className = 'rsvp-time-display';

    const closeBtn = document.createElement('button');
    closeBtn.className = 'rsvp-btn rsvp-btn-close';
    closeBtn.textContent = '\u2715';
    closeBtn.addEventListener('click', close);

    controls.appendChild(prevBtn);
    controls.appendChild(playPauseBtn);
    controls.appendChild(nextBtn);
    controls.appendChild(speedDown);
    controls.appendChild(wpmDisplay);
    controls.appendChild(speedUp);
    controls.appendChild(timeDisplay);
    controls.appendChild(closeBtn);

    // Progress bar
    progressBar = document.createElement('div');
    progressBar.className = 'rsvp-progress-bar';
    progressBar.addEventListener('click', handleProgressClick);

    progressFill = document.createElement('div');
    progressFill.className = 'rsvp-progress-fill';
    progressBar.appendChild(progressFill);

    // Assemble modal
    modal.appendChild(focusLine);
    modal.appendChild(wordDisplay);
    modal.appendChild(controls);
    modal.appendChild(progressBar);
    backdrop.appendChild(modal);
    shadowRoot.appendChild(backdrop);

    document.body.appendChild(hostElement);
  }

  function setupKeyboardListener() {
    keyboardHandler = function (event) {
      if (!isOpen()) return;

      switch (event.key) {
        case ' ':
          event.preventDefault();
          handleTogglePlayPause();
          break;
        case 'ArrowLeft':
          event.preventDefault();
          handlePrevWord();
          break;
        case 'ArrowRight':
          event.preventDefault();
          handleNextWord();
          break;
        case 'ArrowUp':
          event.preventDefault();
          handleIncreaseWPM();
          break;
        case 'ArrowDown':
          event.preventDefault();
          handleDecreaseWPM();
          break;
        case 'Escape':
          event.preventDefault();
          close();
          break;
      }
    };

    document.addEventListener('keydown', keyboardHandler);
  }

  /**
   * Embedded CSS — loaded into shadow DOM to avoid needing fetch for the CSS file.
   * Values match the UI Design Specs in CLAUDE.md.
   */
  function getEmbeddedCSS() {
    return `
      .rsvp-backdrop {
        position: fixed;
        top: 0;
        left: 0;
        width: 100%;
        height: 100%;
        background: rgba(0, 0, 0, 0.85);
        display: flex;
        align-items: center;
        justify-content: center;
        z-index: 2147483647;
        font-family: monospace;
      }

      .rsvp-modal {
        background: #1a1a2e;
        border-radius: 12px;
        padding: 40px 32px 24px;
        max-width: 700px;
        width: 90%;
        position: relative;
      }

      .rsvp-focus-line {
        position: absolute;
        top: 20px;
        bottom: 80px;
        left: 50%;
        width: 2px;
        background: rgba(231, 76, 60, 0.3);
        transform: translateX(-50%);
        pointer-events: none;
      }

      .rsvp-word-display {
        display: flex;
        align-items: center;
        justify-content: center;
        height: 80px;
        font-size: 40px;
        margin-bottom: 32px;
      }

      .rsvp-word-before {
        text-align: right;
        width: 280px;
        color: #ffffff;
        overflow: hidden;
      }

      .rsvp-word-orp {
        color: #E74C3C;
        font-weight: bold;
        width: auto;
        text-align: center;
      }

      .rsvp-word-after {
        text-align: left;
        width: 280px;
        color: #ffffff;
        overflow: hidden;
      }

      .rsvp-controls {
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 16px;
        margin-bottom: 16px;
      }

      .rsvp-btn {
        background: none;
        border: none;
        color: #a0a0a0;
        font-size: 20px;
        cursor: pointer;
        padding: 4px 8px;
        font-family: monospace;
        transition: color 0.15s;
      }

      .rsvp-btn:hover {
        color: #ffffff;
      }

      .rsvp-btn-play {
        font-size: 28px;
      }

      .rsvp-btn-close {
        margin-left: auto;
      }

      .rsvp-wpm-display {
        color: #a0a0a0;
        font-size: 14px;
        min-width: 80px;
        text-align: center;
      }

      .rsvp-time-display {
        color: #a0a0a0;
        font-size: 14px;
        min-width: 50px;
        text-align: center;
      }

      .rsvp-progress-bar {
        width: 100%;
        height: 6px;
        background: #333;
        border-radius: 3px;
        cursor: pointer;
        overflow: hidden;
      }

      .rsvp-progress-fill {
        height: 100%;
        background: #E74C3C;
        width: 0%;
        border-radius: 3px;
        transition: width 0.1s;
      }
    `;
  }

  // --- Public API ---

  /**
   * Show the RSVP overlay and begin displaying words.
   * Starts paused on the first word.
   * @param {string[]} words - Array of words from RSVPEngine.parseText()
   * @param {{ wpm: number }} settings - Initial settings
   */
  function show(words, settings) {
    if (isOpen()) {
      close();
    }

    if (!words || words.length === 0) return;

    playbackState = createPlaybackState(words, settings);

    buildOverlayDOM();
    setupKeyboardListener();
    renderCurrentWord();
  }

  /**
   * Close and clean up the overlay.
   * Removes DOM elements, clears timers, removes event listeners.
   */
  function close() {
    clearTimeout(playbackTimer);
    playbackTimer = null;

    if (keyboardHandler) {
      document.removeEventListener('keydown', keyboardHandler);
      keyboardHandler = null;
    }

    if (hostElement && hostElement.parentNode) {
      hostElement.parentNode.removeChild(hostElement);
    }

    hostElement = null;
    shadowRoot = null;
    playbackState = null;
    wordBeforeEl = null;
    wordOrpEl = null;
    wordAfterEl = null;
    playPauseBtn = null;
    wpmDisplay = null;
    timeDisplay = null;
    progressFill = null;
    progressBar = null;
  }

  /**
   * Check if the overlay is currently open.
   * @returns {boolean}
   */
  function isOpen() {
    return hostElement !== null;
  }

  window.RSVPUI = { show, close, isOpen };

  // Export state factory for testing
  window._createPlaybackState = createPlaybackState;
})();
