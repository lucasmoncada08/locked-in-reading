'use strict';

(function () {
  const ORP_BRACKETS = [
    { maxLength: 3, index: 0 },
    { maxLength: 5, index: 1 },
    { maxLength: 9, index: 2 }
  ];
  const ORP_DEFAULT_INDEX = 3;

  const SENTENCE_END_PATTERN = /[.!?]/;
  const CLAUSE_PAUSE_PATTERN = /[,;:]/;
  const LEADING_PUNCT_PATTERN = /^[^\p{L}\p{N}]+/u;
  const TRAILING_PUNCT_PATTERN = /[^\p{L}\p{N}]+$/u;

  const SENTENCE_END_MULTIPLIER = 1.5;
  const CLAUSE_PAUSE_MULTIPLIER = 1.2;
  const LONG_WORD_MULTIPLIER = 1.2;
  const LONG_WORD_THRESHOLD = 8;
  const MS_PER_MINUTE = 60000;
  const SECONDS_PER_MINUTE = 60;

  /**
   * Strip leading and trailing punctuation from a word.
   * @param {string} word
   * @returns {{ stripped: string, leadingCount: number }}
   */
  function stripPunctuation(word) {
    const leadingMatch = word.match(LEADING_PUNCT_PATTERN);
    const leadingCount = leadingMatch ? leadingMatch[0].length : 0;
    const stripped = word.replace(LEADING_PUNCT_PATTERN, '').replace(TRAILING_PUNCT_PATTERN, '');
    return { stripped, leadingCount };
  }

  /**
   * Normalize whitespace and split text into word array.
   * @param {string} text - Raw selected text
   * @returns {string[]} Array of words (no empty strings)
   */
  function parseText(text) {
    return text.split(/\s+/).filter(Boolean);
  }

  /**
   * Calculate the Optimal Recognition Point index for a word.
   * @param {string} word - Single word (may contain punctuation)
   * @returns {number} Zero-based index of the ORP character
   */
  function getORPIndex(word) {
    const { stripped, leadingCount } = stripPunctuation(word);
    const length = stripped.length;

    let baseIndex = ORP_DEFAULT_INDEX;
    for (const bracket of ORP_BRACKETS) {
      if (length <= bracket.maxLength) {
        baseIndex = bracket.index;
        break;
      }
    }

    return baseIndex + leadingCount;
  }

  /**
   * Split a word into three parts around the ORP character.
   * @param {string} word - Single word
   * @returns {{ before: string, orp: string, after: string }}
   */
  function splitWord(word) {
    if (!word) {
      return { before: '', orp: '', after: '' };
    }
    const orpIndex = getORPIndex(word);
    return {
      before: word.slice(0, orpIndex),
      orp: word[orpIndex],
      after: word.slice(orpIndex + 1)
    };
  }

  /**
   * Calculate display duration for a word in milliseconds.
   * @param {string} word - Single word
   * @param {number} wpm - Words per minute (50-1000)
   * @returns {number} Delay in milliseconds
   */
  function getWordDelay(word, wpm) {
    const baseDelay = MS_PER_MINUTE / wpm;
    const { stripped } = stripPunctuation(word);
    const lastChar = word[word.length - 1];

    let punctuationMultiplier = 1;
    if (SENTENCE_END_PATTERN.test(lastChar)) {
      punctuationMultiplier = SENTENCE_END_MULTIPLIER;
    } else if (CLAUSE_PAUSE_PATTERN.test(lastChar)) {
      punctuationMultiplier = CLAUSE_PAUSE_MULTIPLIER;
    }

    // Check all chars for sentence-end if last char was clause pause
    if (punctuationMultiplier < SENTENCE_END_MULTIPLIER) {
      for (let i = word.length - 1; i >= 0; i--) {
        if (SENTENCE_END_PATTERN.test(word[i])) {
          punctuationMultiplier = SENTENCE_END_MULTIPLIER;
          break;
        }
      }
    }

    const longWordMultiplier = stripped.length >= LONG_WORD_THRESHOLD ? LONG_WORD_MULTIPLIER : 1;

    return baseDelay * punctuationMultiplier * longWordMultiplier;
  }

  /**
   * Format remaining time as "M:SS".
   * @param {number} wordsRemaining - Number of words left
   * @param {number} wpm - Current WPM
   * @returns {string} Formatted time string, e.g. "2:30"
   */
  function formatTime(wordsRemaining, wpm) {
    const totalSeconds = Math.floor((wordsRemaining / wpm) * SECONDS_PER_MINUTE);
    const minutes = Math.floor(totalSeconds / SECONDS_PER_MINUTE);
    const seconds = totalSeconds % SECONDS_PER_MINUTE;
    return `${minutes}:${String(seconds).padStart(2, '0')}`;
  }

  window.RSVPEngine = { parseText, getORPIndex, splitWord, getWordDelay, formatTime };
})();
