module.exports = {
  ci: {
    collect: {
      url: ['http://localhost:3100/'],
      numberOfRuns: 1,
      startServerCommand: 'npm run start -- -p 3100',
      startServerReadyPattern: 'Local:',
      startServerReadyTimeout: 60_000,
      settings: {
        // GitHub Actions runners disable the Chrome sandbox; dev/shm is also small there.
        chromeFlags: '--no-sandbox --disable-setuid-sandbox --disable-dev-shm-usage',
      },
    },
    assert: {
      assertions: {
        'categories:performance': ['warn', { minScore: 0.7 }],
        'categories:accessibility': ['error', { minScore: 0.9 }],
        'categories:best-practices': ['warn', { minScore: 0.9 }],
        'categories:seo': ['warn', { minScore: 0.9 }],
        'cumulative-layout-shift': ['warn', { maxNumericValue: 0.1 }],
        'total-blocking-time': ['warn', { maxNumericValue: 600 }],
      },
    },
    upload: {
      target: 'filesystem',
      outputDir: '.lighthouseci',
    },
  },
};
