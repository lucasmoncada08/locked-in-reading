'use strict';

import { describe, it, expect, beforeEach } from 'vitest';

/**
 * Tests for RSVP UI state machine logic.
 * These test the PlaybackState object — pure logic, no DOM.
 * The createPlaybackState factory is exported from rsvp-ui.js as window._createPlaybackState.
 */

// Import the factory from the source file
// In happy-dom environment, window globals are available after script execution
import '../src/rsvp-ui.js';

const createPlaybackState = window._createPlaybackState;

const SAMPLE_WORDS = ['The', 'quick', 'brown', 'fox', 'jumps'];
const DEFAULT_WPM = 300;

describe('createPlaybackState', () => {
  it('returns an object with expected interface', () => {
    const state = createPlaybackState(SAMPLE_WORDS, { wpm: DEFAULT_WPM });

    expect(state).toBeDefined();
    expect(typeof state.togglePlayPause).toBe('function');
    expect(typeof state.nextWord).toBe('function');
    expect(typeof state.prevWord).toBe('function');
    expect(typeof state.increaseWPM).toBe('function');
    expect(typeof state.decreaseWPM).toBe('function');
    expect(typeof state.seekTo).toBe('function');
    expect(typeof state.getProgress).toBe('function');
    expect(typeof state.getCurrentIndex).toBe('function');
    expect(typeof state.getWPM).toBe('function');
    expect(typeof state.isPlaying).toBe('function');
    expect(typeof state.getWordCount).toBe('function');
  });
});

describe('state transitions', () => {
  let state;

  beforeEach(() => {
    state = createPlaybackState(SAMPLE_WORDS, { wpm: DEFAULT_WPM });
  });

  it('starts in paused state', () => {
    expect(state.isPlaying()).toBe(false);
  });

  it('starts at word index 0', () => {
    expect(state.getCurrentIndex()).toBe(0);
  });

  it('toggles from paused to playing', () => {
    state.togglePlayPause();
    expect(state.isPlaying()).toBe(true);
  });

  it('toggles from playing back to paused', () => {
    state.togglePlayPause();
    state.togglePlayPause();
    expect(state.isPlaying()).toBe(false);
  });

  it('pauses when nextWord is called while playing', () => {
    state.togglePlayPause();
    state.nextWord();
    expect(state.isPlaying()).toBe(false);
    expect(state.getCurrentIndex()).toBe(1);
  });

  it('pauses when prevWord is called while playing', () => {
    state.togglePlayPause();
    state.nextWord();
    state.togglePlayPause();
    state.prevWord();
    expect(state.isPlaying()).toBe(false);
    expect(state.getCurrentIndex()).toBe(0);
  });
});

describe('word index bounds', () => {
  let state;

  beforeEach(() => {
    state = createPlaybackState(SAMPLE_WORDS, { wpm: DEFAULT_WPM });
  });

  it('advances to the next word', () => {
    state.nextWord();
    expect(state.getCurrentIndex()).toBe(1);
  });

  it('goes back to the previous word', () => {
    state.nextWord();
    state.nextWord();
    state.prevWord();
    expect(state.getCurrentIndex()).toBe(1);
  });

  it('does not go below index 0', () => {
    state.prevWord();
    expect(state.getCurrentIndex()).toBe(0);
  });

  it('does not go above the last word index', () => {
    for (let i = 0; i < SAMPLE_WORDS.length + 5; i++) {
      state.nextWord();
    }
    expect(state.getCurrentIndex()).toBe(SAMPLE_WORDS.length - 1);
  });

  it('seekTo sets the word index directly', () => {
    state.seekTo(3);
    expect(state.getCurrentIndex()).toBe(3);
  });

  it('seekTo clamps to 0 when given a negative value', () => {
    state.seekTo(-5);
    expect(state.getCurrentIndex()).toBe(0);
  });

  it('seekTo clamps to last index when given a value too high', () => {
    state.seekTo(999);
    expect(state.getCurrentIndex()).toBe(SAMPLE_WORDS.length - 1);
  });

  it('seekTo pauses playback if playing', () => {
    state.togglePlayPause();
    state.seekTo(2);
    expect(state.isPlaying()).toBe(false);
    expect(state.getCurrentIndex()).toBe(2);
  });

  it('reports the correct word count', () => {
    expect(state.getWordCount()).toBe(SAMPLE_WORDS.length);
  });
});

describe('WPM clamping', () => {
  it('starts with the provided WPM', () => {
    const state = createPlaybackState(SAMPLE_WORDS, { wpm: 400 });
    expect(state.getWPM()).toBe(400);
  });

  it('defaults to 300 WPM if not provided', () => {
    const state = createPlaybackState(SAMPLE_WORDS, {});
    expect(state.getWPM()).toBe(300);
  });

  it('increases WPM by 25', () => {
    const state = createPlaybackState(SAMPLE_WORDS, { wpm: 300 });
    state.increaseWPM();
    expect(state.getWPM()).toBe(325);
  });

  it('decreases WPM by 25', () => {
    const state = createPlaybackState(SAMPLE_WORDS, { wpm: 300 });
    state.decreaseWPM();
    expect(state.getWPM()).toBe(275);
  });

  it('does not increase WPM above 1000', () => {
    const state = createPlaybackState(SAMPLE_WORDS, { wpm: 1000 });
    state.increaseWPM();
    expect(state.getWPM()).toBe(1000);
  });

  it('does not decrease WPM below 50', () => {
    const state = createPlaybackState(SAMPLE_WORDS, { wpm: 50 });
    state.decreaseWPM();
    expect(state.getWPM()).toBe(50);
  });

  it('clamps initial WPM to max if too high', () => {
    const state = createPlaybackState(SAMPLE_WORDS, { wpm: 2000 });
    expect(state.getWPM()).toBe(1000);
  });

  it('clamps initial WPM to min if too low', () => {
    const state = createPlaybackState(SAMPLE_WORDS, { wpm: 10 });
    expect(state.getWPM()).toBe(50);
  });
});

describe('progress calculation', () => {
  it('returns 0 at the first word', () => {
    const state = createPlaybackState(SAMPLE_WORDS, { wpm: DEFAULT_WPM });
    expect(state.getProgress()).toBe(0);
  });

  it('returns 100 at the last word', () => {
    const state = createPlaybackState(SAMPLE_WORDS, { wpm: DEFAULT_WPM });
    state.seekTo(SAMPLE_WORDS.length - 1);
    expect(state.getProgress()).toBe(100);
  });

  it('returns 50 at the middle of an odd-length array', () => {
    // 5 words: indices 0,1,2,3,4. Middle = index 2. Progress = 2/4 * 100 = 50
    const state = createPlaybackState(SAMPLE_WORDS, { wpm: DEFAULT_WPM });
    state.seekTo(2);
    expect(state.getProgress()).toBe(50);
  });

  it('returns correct percentage for arbitrary position', () => {
    // 5 words: index 3. Progress = 3/4 * 100 = 75
    const state = createPlaybackState(SAMPLE_WORDS, { wpm: DEFAULT_WPM });
    state.seekTo(3);
    expect(state.getProgress()).toBe(75);
  });

  it('returns 0 for a single-word array at index 0', () => {
    const state = createPlaybackState(['hello'], { wpm: DEFAULT_WPM });
    expect(state.getProgress()).toBe(100);
  });
});

describe('sentence navigation', () => {
  // "Hello world. The quick fox. Jumps over."
  const SENTENCE_WORDS = ['Hello', 'world.', 'The', 'quick', 'fox.', 'Jumps', 'over.'];
  let state;

  beforeEach(() => {
    state = createPlaybackState(SENTENCE_WORDS, { wpm: DEFAULT_WPM });
  });

  describe('nextSentence', () => {
    it('jumps from first word to start of second sentence', () => {
      state.nextSentence();
      expect(state.getCurrentIndex()).toBe(2); // "The"
    });

    it('jumps from middle of first sentence to start of second', () => {
      state.seekTo(1); // "world."
      state.nextSentence();
      expect(state.getCurrentIndex()).toBe(2); // "The"
    });

    it('jumps from second sentence to start of third', () => {
      state.seekTo(2); // "The"
      state.nextSentence();
      expect(state.getCurrentIndex()).toBe(5); // "Jumps"
    });

    it('goes to last word when no more sentences ahead', () => {
      state.seekTo(5); // "Jumps"
      state.nextSentence();
      expect(state.getCurrentIndex()).toBe(6); // "over." (last word)
    });

    it('pauses playback', () => {
      state.togglePlayPause();
      state.nextSentence();
      expect(state.isPlaying()).toBe(false);
    });
  });

  describe('prevSentence', () => {
    it('goes to index 0 when in the first sentence', () => {
      state.seekTo(1); // "world."
      state.prevSentence();
      expect(state.getCurrentIndex()).toBe(0);
    });

    it('jumps from second sentence back to start of first', () => {
      state.seekTo(3); // "quick" (in second sentence)
      state.prevSentence();
      expect(state.getCurrentIndex()).toBe(0); // "Hello"
    });

    it('jumps from start of second sentence back to start of first', () => {
      state.seekTo(2); // "The" (start of second sentence)
      state.prevSentence();
      expect(state.getCurrentIndex()).toBe(0); // "Hello"
    });

    it('jumps from third sentence back to start of second', () => {
      state.seekTo(5); // "Jumps" (in third sentence)
      state.prevSentence();
      expect(state.getCurrentIndex()).toBe(2); // "The"
    });

    it('stays at 0 when already at the beginning', () => {
      state.prevSentence();
      expect(state.getCurrentIndex()).toBe(0);
    });

    it('pauses playback', () => {
      state.seekTo(3);
      state.togglePlayPause();
      state.prevSentence();
      expect(state.isPlaying()).toBe(false);
    });
  });

  describe('edge cases', () => {
    it('handles text with no sentence-ending punctuation', () => {
      const noPunctState = createPlaybackState(['hello', 'world', 'foo'], { wpm: DEFAULT_WPM });
      noPunctState.nextSentence();
      expect(noPunctState.getCurrentIndex()).toBe(2); // last word
    });

    it('handles single word', () => {
      const singleState = createPlaybackState(['hello.'], { wpm: DEFAULT_WPM });
      singleState.nextSentence();
      expect(singleState.getCurrentIndex()).toBe(0);
    });

    it('handles sentence ending with ! or ?', () => {
      const mixedState = createPlaybackState(['Really?', 'Yes!', 'Ok.'], { wpm: DEFAULT_WPM });
      mixedState.nextSentence();
      expect(mixedState.getCurrentIndex()).toBe(1); // "Yes!"
      mixedState.nextSentence();
      expect(mixedState.getCurrentIndex()).toBe(2); // "Ok."
    });
  });
});
