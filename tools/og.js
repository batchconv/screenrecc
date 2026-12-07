// Renders tools/og.html to src/og.png (1200x630) with headless Chrome or Edge. Run: node tools/og.js
const { execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const browsers = [
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome',
];
const exe = browsers.find((b) => fs.existsSync(b));
if (!exe) throw new Error('No Chrome or Edge found');
const out = path.join(__dirname, '..', 'src', 'og.png');
const src = 'file:///' + path.join(__dirname, 'og.html').replace(/\\/g, '/');
execFileSync(exe, ['--headless=new', '--disable-gpu', '--hide-scrollbars', '--allow-file-access-from-files',
  '--window-size=1200,630', '--virtual-time-budget=3000', '--screenshot=' + out, src], { stdio: 'inherit' });
console.log('Wrote ' + out);
