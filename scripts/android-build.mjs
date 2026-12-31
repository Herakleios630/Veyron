import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';

const root = process.cwd();
const task = process.argv[2] ?? 'debug';

if (!['debug', 'release', 'sync'].includes(task)) {
  console.error('Verwendung: node scripts/android-build.mjs [debug|release|sync]');
  process.exit(1);
}

function run(command, args) {
  console.log(`\n> ${command} ${args.join(' ')}`);
  const result = spawnSync(command, args, { cwd: root, stdio: 'inherit' });
  if (result.error) throw result.error;
  if (result.status !== 0) process.exit(result.status ?? 1);
}

run(process.execPath, [path.join(root, 'node_modules', 'typescript', 'bin', 'tsc'), '--noEmit']);
run(process.execPath, [path.join(root, 'node_modules', 'vite', 'bin', 'vite.js'), 'build']);

const source = path.join(root, 'dist');
const target = path.join(root, 'app', 'src', 'main', 'assets', 'www');
if (!fs.existsSync(path.join(source, 'index.html'))) {
  throw new Error('dist/index.html fehlt – Web-Build fehlgeschlagen.');
}
fs.rmSync(target, { recursive: true, force: true });
fs.mkdirSync(target, { recursive: true });
fs.cpSync(source, target, { recursive: true });
console.log(`Web-Assets synchronisiert: ${path.relative(root, target)}`);

if (task === 'sync') process.exit(0);

const gradleTask = task === 'release' ? 'assembleRelease' : 'assembleDebug';
const isWindows = process.platform === 'win32';
const gradle = path.join(root, isWindows ? 'gradlew.bat' : 'gradlew');
console.log(`\n> ${isWindows ? `"${gradle}" ${gradleTask}` : `${gradle} ${gradleTask}`}`);
const gradleOptions = { cwd: root, stdio: ['ignore', 'inherit', 'inherit'], windowsHide: true };
const result = isWindows
  ? spawnSync(`"${gradle}" ${gradleTask}`, { ...gradleOptions, shell: true })
  : spawnSync(gradle, [gradleTask], gradleOptions);
if (result.error) throw result.error;
if (result.status !== 0) process.exit(result.status ?? 1);

const outDir = path.join(root, 'app', 'build', 'outputs', 'apk', task);
if (fs.existsSync(outDir)) {
  for (const file of fs.readdirSync(outDir).filter((name) => name.endsWith('.apk'))) {
    const fullPath = path.join(outDir, file);
    const sizeMb = (fs.statSync(fullPath).size / (1024 * 1024)).toFixed(1);
    console.log(`\nAPK: ${fullPath} (${sizeMb} MB)`);
  }
}
