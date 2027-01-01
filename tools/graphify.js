'use strict';

const { spawnSync } = require('node:child_process');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const envDir = path.join(root, 'node_modules', '.graphify-venv');
const windows = process.platform === 'win32';
const python = path.join(envDir, windows ? 'Scripts/python.exe' : 'bin/python');
const graphify = path.join(envDir, windows ? 'Scripts/graphify.exe' : 'bin/graphify');

function run(command, args) {
  const result = spawnSync(command, args, { stdio: 'inherit' });
  if (result.error) {
    console.error(`Unable to run ${command}: ${result.error.message}`);
    process.exit(1);
  }
  if (result.signal) {
    console.error(`${command} terminated by ${result.signal}`);
    process.exit(1);
  }
  if (result.status !== 0) process.exit(result.status ?? 1);
}

if (process.argv[2] === '--install') {
  const systemPython = windows ? 'py' : 'python3';
  const pythonArgs = windows ? ['-3'] : [];
  run(systemPython, [...pythonArgs, '-m', 'venv', envDir]);
  run(python, ['-m', 'pip', 'install', 'graphifyy==0.9.138']);
} else {
  run(graphify, process.argv.slice(2));
}
