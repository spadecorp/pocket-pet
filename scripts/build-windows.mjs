import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
process.chdir(root);
const runtime = process.env.ELECTRON_WIN_X64_DIST || path.join(root, 'node_modules', 'electron', 'dist');
if (!fs.existsSync(path.join(runtime, 'electron.exe'))) {
  throw new Error('Install dependencies on Windows x64 or set ELECTRON_WIN_X64_DIST to the unpacked win32-x64 Electron runtime.');
}
const version = fs.readFileSync(path.join(runtime, 'version'), 'utf8').trim();
const pkg = JSON.parse(fs.readFileSync('pet/package.json', 'utf8'));
if (version.replace(/^v/, '') !== pkg.devDependencies.electron) throw new Error('Electron runtime version mismatch.');
const output = path.join(root, 'build', 'app');
fs.rmSync(output, { recursive: true, force: true });
fs.cpSync(runtime, output, {
  recursive: true,
  filter(src) {
    const file = path.relative(runtime, src).split(path.sep).join('/');
    if (file.startsWith('locales/')) return ['locales/en-US.pak', 'locales/en-GB.pak'].includes(file);
    return file !== 'resources/default_app.asar';
  }
});
execFileSync(process.execPath, ['scripts/brand.mjs', path.join(output, 'electron.exe'), path.join(output, 'Pocket Pet.exe'), 'pet/assets/icon.ico'], { stdio: 'inherit' });
fs.unlinkSync(path.join(output, 'electron.exe'));
fs.cpSync('pet', path.join(output, 'resources', 'app'), { recursive: true, filter: src => path.basename(src) !== 'node_modules' });
fs.mkdirSync('dist', { recursive: true });
const nsis = process.env.MAKENSIS || 'makensis';
execFileSync(nsis, ['build/installer.nsi'], { stdio: 'inherit' });
