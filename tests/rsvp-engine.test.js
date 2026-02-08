'use strict';

import { describe, it, expect, beforeAll } from 'vitest';

// Load the engine module (IIFE that sets window.RSVPEngine)
beforeAll(async () => {
  // Provide a global window object for Node environment
  globalThis.window = globalThis.window || globalThis;
  await import('../src/rsvp-engine.js');
});

describe('parseText', () => {
  it('splits a normal sentence into words', () => {
    const result = window.RSVPEngine.parseText('hello world foo');
    expect(result).toEqual(['hello', 'world', 'foo']);
  });

  it('handles extra spaces between words', () => {
    const result = window.RSVPEngine.parseText('hello    world');
    expect(result).toEqual(['hello', 'world']);
  });

  it('handles tabs and newlines as whitespace', () => {
    const result = window.RSVPEngine.parseText("hello\tworld\nfoo");
    expect(result).toEqual(['hello', 'world', 'foo']);
  });

  it('returns empty array for empty string', () => {
    const result = window.RSVPEngine.parseText('');
    expect(result).toEqual([]);
  });

  it('returns empty array for whitespace-only input', () => {
    const result = window.RSVPEngine.parseText('   \t\n  ');
    expect(result).toEqual([]);
  });

  it('handles a single word', () => {
    const result = window.RSVPEngine.parseText('hello');
    expect(result).toEqual(['hello']);
  });

  it('preserves unicode characters', () => {
    const result = window.RSVPEngine.parseText('cafe\u0301 nai\u0308ve');
    expect(result).toEqual(['cafe\u0301', 'nai\u0308ve']);
  });

  it('handles leading and trailing whitespace', () => {
    const result = window.RSVPEngine.parseText('  hello world  ');
    expect(result).toEqual(['hello', 'world']);
  });
});

describe('getORPIndex', () => {
  // 1-3 chars -> index 0
  it('returns 0 for a 1-character word', () => {
    expect(window.RSVPEngine.getORPIndex('I')).toBe(0);
  });

  it('returns 0 for a 2-character word', () => {
    expect(window.RSVPEngine.getORPIndex('to')).toBe(0);
  });

  it('returns 0 for a 3-character word', () => {
    expect(window.RSVPEngine.getORPIndex('the')).toBe(0);
  });

  // 4-5 chars -> index 1
  it('returns 1 for a 4-character word', () => {
    expect(window.RSVPEngine.getORPIndex('that')).toBe(1);
  });

  it('returns 1 for a 5-character word', () => {
    expect(window.RSVPEngine.getORPIndex('world')).toBe(1);
  });

  // 6-9 chars -> index 2
  it('returns 2 for a 6-character word', () => {
    expect(window.RSVPEngine.getORPIndex('simple')).toBe(2);
  });

  it('returns 2 for a 9-character word', () => {
    expect(window.RSVPEngine.getORPIndex('beginning')).toBe(2);
  });

  // 10+ chars -> index 3
  it('returns 3 for a 10-character word', () => {
    expect(window.RSVPEngine.getORPIndex('understand')).toBe(3);
  });

  it('returns 3 for a 13-character word', () => {
    expect(window.RSVPEngine.getORPIndex('communication')).toBe(3);
  });

  // Leading punctuation offset
  it('offsets index forward by leading punctuation count', () => {
    // "hello has 1 leading punct, stripped = hello (5 chars) -> base index 1, + 1 offset = 2
    expect(window.RSVPEngine.getORPIndex('"hello')).toBe(2);
  });

  it('offsets index forward by multiple leading punctuation chars', () => {
    // ("hi has 2 leading punct, stripped = hi (2 chars) -> base index 0, + 2 offset = 2
    expect(window.RSVPEngine.getORPIndex('("hi')).toBe(2);
  });

  // Trailing punctuation has no effect
  it('does not change index for trailing punctuation', () => {
    // world. -> stripped = world (5 chars) -> index 1, trailing punct doesn't offset
    expect(window.RSVPEngine.getORPIndex('world.')).toBe(1);
  });

  it('does not change index for trailing question mark', () => {
    // what? -> stripped = what (4 chars) -> index 1
    expect(window.RSVPEngine.getORPIndex('what?')).toBe(1);
  });

  // Combined leading and trailing punctuation
  it('handles both leading and trailing punctuation', () => {
    // "hello!" -> 1 leading, stripped = hello (5 chars) -> base 1, + 1 = 2
    expect(window.RSVPEngine.getORPIndex('"hello!')).toBe(2);
  });
});

describe('splitWord', () => {
  it('splits a short word correctly', () => {
    // "the" -> ORP index 0 -> before: "", orp: "t", after: "he"
    const result = window.RSVPEngine.splitWord('the');
    expect(result).toEqual({ before: '', orp: 't', after: 'he' });
  });

  it('splits a medium word correctly', () => {
    // "world" -> ORP index 1 -> before: "w", orp: "o", after: "rld"
    const result = window.RSVPEngine.splitWord('world');
    expect(result).toEqual({ before: 'w', orp: 'o', after: 'rld' });
  });

  it('splits a longer word correctly', () => {
    // "simple" -> ORP index 2 -> before: "si", orp: "m", after: "ple"
    const result = window.RSVPEngine.splitWord('simple');
    expect(result).toEqual({ before: 'si', orp: 'm', after: 'ple' });
  });

  it('splits a single character word', () => {
    // "I" -> ORP index 0 -> before: "", orp: "I", after: ""
    const result = window.RSVPEngine.splitWord('I');
    expect(result).toEqual({ before: '', orp: 'I', after: '' });
  });

  it('splits a word with trailing punctuation', () => {
    // "world." -> ORP index 1 -> before: "w", orp: "o", after: "rld."
    const result = window.RSVPEngine.splitWord('world.');
    expect(result).toEqual({ before: 'w', orp: 'o', after: 'rld.' });
  });

  it('splits a word with leading punctuation', () => {
    // '"hello' -> ORP index 2 -> before: '"h', orp: 'e', after: 'llo'
    const result = window.RSVPEngine.splitWord('"hello');
    expect(result).toEqual({ before: '"h', orp: 'e', after: 'llo' });
  });

  it('splits a word with both leading and trailing punctuation', () => {
    // '"hello!' -> ORP index 2 -> before: '"h', orp: 'e', after: 'llo!'
    const result = window.RSVPEngine.splitWord('"hello!');
    expect(result).toEqual({ before: '"h', orp: 'e', after: 'llo!' });
  });

  it('returns empty parts for empty string', () => {
    const result = window.RSVPEngine.splitWord('');
    expect(result).toEqual({ before: '', orp: '', after: '' });
  });
});

describe('getWordDelay', () => {
  const BASE_WPM = 300;
  const BASE_DELAY = 60000 / BASE_WPM; // 200ms

  it('returns base delay for a simple short word', () => {
    expect(window.RSVPEngine.getWordDelay('hello', BASE_WPM)).toBe(BASE_DELAY);
  });

  it('calculates base delay correctly at different WPM', () => {
    expect(window.RSVPEngine.getWordDelay('hello', 600)).toBe(100);
  });

  // Sentence-ending punctuation: 1.5x
  it('applies 1.5x multiplier for sentence-ending period', () => {
    expect(window.RSVPEngine.getWordDelay('end.', BASE_WPM)).toBe(BASE_DELAY * 1.5);
  });

  it('applies 1.5x multiplier for exclamation mark', () => {
    expect(window.RSVPEngine.getWordDelay('wow!', BASE_WPM)).toBe(BASE_DELAY * 1.5);
  });

  it('applies 1.5x multiplier for question mark', () => {
    expect(window.RSVPEngine.getWordDelay('what?', BASE_WPM)).toBe(BASE_DELAY * 1.5);
  });

  // Comma/semicolon/colon: 1.2x
  it('applies 1.2x multiplier for comma', () => {
    expect(window.RSVPEngine.getWordDelay('well,', BASE_WPM)).toBe(BASE_DELAY * 1.2);
  });

  it('applies 1.2x multiplier for semicolon', () => {
    expect(window.RSVPEngine.getWordDelay('also;', BASE_WPM)).toBe(BASE_DELAY * 1.2);
  });

  it('applies 1.2x multiplier for colon', () => {
    expect(window.RSVPEngine.getWordDelay('note:', BASE_WPM)).toBe(BASE_DELAY * 1.2);
  });

  // Long words (stripped length >= 8): 1.2x
  it('applies 1.2x multiplier for long words (8+ chars)', () => {
    // "absolute" is 8 chars
    expect(window.RSVPEngine.getWordDelay('absolute', BASE_WPM)).toBe(BASE_DELAY * 1.2);
  });

  it('does not apply long word multiplier for 7-char words', () => {
    // "amazing" is 7 chars
    expect(window.RSVPEngine.getWordDelay('amazing', BASE_WPM)).toBe(BASE_DELAY);
  });

  // Stacking: long word + punctuation
  it('stacks long word multiplier with sentence-end multiplier (1.8x)', () => {
    // "absolute." -> 8 chars stripped, ends with period -> 1.5 * 1.2 = 1.8
    expect(window.RSVPEngine.getWordDelay('absolute.', BASE_WPM)).toBe(BASE_DELAY * 1.8);
  });

  it('stacks long word multiplier with comma multiplier (1.44x)', () => {
    // "absolute," -> 8 chars stripped, ends with comma -> 1.2 * 1.2 = 1.44
    expect(window.RSVPEngine.getWordDelay('absolute,', BASE_WPM)).toBe(BASE_DELAY * 1.44);
  });

  // Punctuation multipliers do NOT stack with each other
  it('uses largest punctuation multiplier, not both', () => {
    // "end.," -> sentence-end (1.5) beats comma (1.2), short word -> 1.5x
    // (edge case: word has both . and , — use largest)
    expect(window.RSVPEngine.getWordDelay('end.,', BASE_WPM)).toBe(BASE_DELAY * 1.5);
  });
});

describe('formatTime', () => {
  it('formats exactly one minute', () => {
    // 300 words at 300 WPM = 1 minute
    expect(window.RSVPEngine.formatTime(300, 300)).toBe('1:00');
  });

  it('formats zero remaining words', () => {
    expect(window.RSVPEngine.formatTime(0, 300)).toBe('0:00');
  });

  it('formats 30 seconds', () => {
    // 150 words at 300 WPM = 0.5 minutes = 30 seconds
    expect(window.RSVPEngine.formatTime(150, 300)).toBe('0:30');
  });

  it('formats multiple minutes with seconds', () => {
    // 750 words at 300 WPM = 2.5 minutes = 2:30
    expect(window.RSVPEngine.formatTime(750, 300)).toBe('2:30');
  });

  it('pads seconds with leading zero', () => {
    // 310 words at 300 WPM = 1.0333 minutes = 1 min 2 sec
    expect(window.RSVPEngine.formatTime(310, 300)).toBe('1:02');
  });

  it('rounds down partial seconds', () => {
    // 1 word at 300 WPM = 0.2 seconds -> 0:00
    expect(window.RSVPEngine.formatTime(1, 300)).toBe('0:00');
  });

  it('handles large values', () => {
    // 3000 words at 300 WPM = 10 minutes
    expect(window.RSVPEngine.formatTime(3000, 300)).toBe('10:00');
  });
});
