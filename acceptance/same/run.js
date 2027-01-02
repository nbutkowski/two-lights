// npm run same [-- <commit, tag, branch or folder>] [-g scenario]
const { spawnSync } = require('child_process'), path = require('path'); const args = process.argv.slice(2), against = args[0] && !args[0].startsWith('-') ? args.shift() : 'HEAD';
process.exit(spawnSync('npx', ['playwright', 'test', '--config=' + path.join(__dirname, 'playwright.config.js'), ...args], { stdio: 'inherit', cwd: path.resolve(__dirname, '..'), env: { ...process.env, SAME_AS: against } }).status);
