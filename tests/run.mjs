// Runs every tests/*.test.mjs file, a few at a time, and prints one line for each.
// A file that fails prints its output too. `npm test -- roads` runs only the names that match.
import { spawn } from 'node:child_process';
import { readdirSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { fileURLToPath } from 'node:url';

const here = fileURLToPath(new URL('.', import.meta.url));
const wanted = process.argv.slice(2);
const files = readdirSync(here)
  .filter(f => f.endsWith('.test.mjs') && (!wanted.length || wanted.some(w => f.includes(w))))
  .sort();
if (!files.length) {
  console.error(`No test file matches ${wanted.join(', ')}`);
  process.exit(1);
}

const run = file => new Promise(resolve => {
  let text = '';
  const child = spawn(process.execPath, [here + file], { cwd: fileURLToPath(new URL('..', import.meta.url)) });
  child.stdout.on('data', d => { text += d; });
  child.stderr.on('data', d => { text += d; });
  child.on('close', code => resolve({ file, ok: code === 0, text }));
});

const started = Date.now();
const failed = [];
let checks = 0;
const queue = [...files];
await Promise.all(Array.from({ length: Math.min(4, availableParallelism()) }, async () => {
  while (queue.length) {
    const { file, ok, text } = await run(queue.shift());
    const passed = Number(/(\d+) passed/.exec(text)?.[1] ?? 0);
    checks += passed;
    console.log(`${ok ? 'ok    ' : 'FAILED'} ${file.replace('.test.mjs', '')} (${passed})`);
    if (!ok) failed.push({ file, text });
  }
}));
for (const { file, text } of failed) {
  // Every check prints a line, so leave out the ones that passed.
  console.log(`\n--- ${file} ---\n${text.split('\n').filter(l => !l.startsWith('PASS')).join('\n').trim()}`);
}
const seconds = ((Date.now() - started) / 1000).toFixed(1);
console.log(`\n${files.length - failed.length} of ${files.length} files passed, ${checks} checks, ${seconds} s`);
process.exit(failed.length ? 1 : 0);
