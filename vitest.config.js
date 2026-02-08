import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    projects: [
      {
        // Engine tests run in plain Node (no DOM needed)
        test: {
          name: 'engine',
          include: ['tests/rsvp-engine.test.js'],
          environment: 'node',
        },
      },
      {
        // UI logic tests need a DOM environment
        test: {
          name: 'ui',
          include: ['tests/rsvp-ui-logic.test.js'],
          environment: 'happy-dom',
        },
      },
      {
        // Integration tests need a DOM environment for content script simulation
        test: {
          name: 'integration',
          include: ['tests/integration.test.js'],
          environment: 'happy-dom',
        },
      },
    ],
  },
});
