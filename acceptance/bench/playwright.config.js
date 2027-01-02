// benchmarks run alone, one at a time: anything else on the machine is in the numbers
const base = require('../playwright.config');
module.exports = { ...base, testDir: '.', testMatch: '*.bench.js', outputDir: '../results-bench', workers: 1, reporter: 'list', projects: base.projects.filter(p => p.name === 'android') };
