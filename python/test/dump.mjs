// Prints the curriculum and engine as JSON for check_lessons.py.
import fs from 'node:fs'; import vm from 'node:vm';
const dir = new URL('../', import.meta.url);
const src = ['engine.js', 'lessons-1.js', 'lessons-2.js', 'lessons-3.js'].map(f => fs.readFileSync(new URL(f, dir), 'utf8')).join('\n');
const r = vm.runInNewContext(src + ';({E:ENGINE_PY,S:STOPS})');
process.stdout.write(JSON.stringify({ engine: r.E, stops: r.S.map(s => ({ id: s.id, name: s.name, task: s.task, steps: s.steps || [] })) }));
