// a slip in a shared part breaks every scenario; three failures are enough to see it
module.exports = { testDir: '.', outputDir: '../results-same', fullyParallel: true, workers: 7, maxFailures: 3, reporter: 'list', projects: [{ name: 'same' }] };
