'use strict';
// Runs cmake-js, using the CMake bundled with Visual Studio when there is none on the PATH.
const { spawnSync, execFileSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

function hasCMake() {
  return spawnSync('cmake', ['--version'], { stdio: 'ignore' }).status === 0;
}

function findVisualStudioCMake() {
  const vswhere = path.join(
    process.env['ProgramFiles(x86)'] || 'C:\\Program Files (x86)',
    'Microsoft Visual Studio/Installer/vswhere.exe',
  );
  if (!fs.existsSync(vswhere)) return null;
  const found = execFileSync(vswhere, [
    '-latest', '-products', '*', '-find', '**\\CMake\\bin\\cmake.exe',
  ], { encoding: 'utf8' });
  return found.split(/\r?\n/).find(Boolean) || null;
}

const args = [require.resolve('cmake-js/bin/cmake-js'), 'build', '--parallel', String(os.cpus().length)];

if (!hasCMake()) {
  const cmake = process.platform === 'win32' ? findVisualStudioCMake() : null;
  if (!cmake) {
    console.error('wx-node: CMake 3.24 or later is required to build from source (https://cmake.org).');
    process.exit(1);
  }
  args.push('--cmake-path', cmake);
}

const result = spawnSync(process.execPath, [...args, ...process.argv.slice(2)], {
  cwd: path.join(__dirname, '..'),
  stdio: 'inherit',
});
process.exit(result.status ?? 1);
