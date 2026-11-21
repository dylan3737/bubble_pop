// Runs every test/*.test.js file, each in a fresh copy of the app, and reports the results.
// Usage: npm test (on Linux without a desktop: xvfb-run -a npm test)
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');

const electron = require('electron'); // Path to the Electron binary (downloads it on first use)
const root = path.join(__dirname, '..');
const only = process.argv[2]; // Optional: run just the test files whose name contains this

const files = fs.readdirSync(__dirname)
  .filter((f) => f.endsWith('.test.js') && (!only || f.includes(only)))
  .sort();

function runFile(file) {
  return new Promise((resolve) => {
    console.log(file);
    const child = spawn(electron, ['--no-sandbox', '--require', path.join(__dirname, 'harness.js'), root], {
      env: { ...process.env, BUBBLE_TEST: path.join(__dirname, file) },
      stdio: ['ignore', 'pipe', 'pipe']
    });
    // Show the harness's results; drop Chromium's own log noise
    child.stdout.on('data', (data) => process.stdout.write(data));
    let stderr = '';
    child.stderr.on('data', (data) => { stderr += data; });
    const timer = setTimeout(() => {
      console.log('  FAILED  timed out after 90 seconds');
      child.kill();
    }, 90000);
    child.on('exit', (code) => {
      clearTimeout(timer);
      if (code !== 0 && /Uncaught|Error:/.test(stderr)) {
        console.log(stderr.split('\n').filter((l) => /Uncaught|Error/.test(l)).slice(0, 5).join('\n'));
      }
      resolve(code === 0);
    });
  });
}

(async () => {
  let failedFiles = 0;
  for (const file of files) {
    if (!(await runFile(file))) failedFiles++;
  }
  console.log(failedFiles ? `\n${failedFiles} of ${files.length} test files failed` : `\nAll ${files.length} test files passed`);
  process.exit(failedFiles ? 1 : 0);
})();
