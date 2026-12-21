{
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const md = s => esc(s).replace(/`([^`\n]+)`/g, '<code>$1</code>').replace(/\*\*(.+?)\*\*/g, '<b>$1</b>');
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };

// ---------- saved progress ----------
const KEY = 'snake-charmer-v1';
const blank = () => ({ start: null, done: {}, quiz: {}, draft: {}, hints: {}, tries: {}, step: {}, open: false });
let S = blank(), saveOk = true;
try { S = { ...blank(), ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch { saveOk = false; }
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); saveOk = true; } catch { saveOk = false; } };

const byId = Object.fromEntries(STOPS.map((s, i) => [s.id, Object.assign(s, { i })]));
const isDone = s => !!S.done[s.id];
const xp = () => Object.values(S.done).reduce((a, b) => a + b, 0) + Object.values(S.quiz).filter(v => v === 1).length * 10;
const RANKS = [[0, 'Egg'], [150, 'Hatchling'], [500, 'Grass snake'], [1000, 'Viper'], [1700, 'Cobra'], [2300, 'Python']];
const rank = () => RANKS.filter(r => xp() >= r[0]).pop()[1];
const worldOpen = w => S.open || w === 0 || isDone(byId[WORLDS[w - 1].boss.id]) || STOPS.some(s => s.w >= w && isDone(s));
// A boss can be fought at any time once its world is open: winning is how you test out.
const stopOpen = s => worldOpen(s.w);
const nextStop = () => STOPS.find(s => !isDone(s) && worldOpen(s.w) && !(isDone(byId[WORLDS[s.w].boss.id]))) || STOPS.find(s => !isDone(s));

const dayNow = () => { if (!S.start) return 1; const a = new Date(S.start), b = new Date(); a.setHours(0, 0, 0, 0); b.setHours(0, 0, 0, 0); return Math.round((b - a) / 864e5) + 1; };

function drawTop() {
  const n = STOPS.filter(isDone).length;
  $('bar').innerHTML = STOPS.map(s => `<i class="${isDone(s) ? 'd ' : ''}${s.isBoss ? 'b' : ''}"></i>`).join('');
  $('count').textContent = `${n} of ${STOPS.length}`;
}

// ---------- map ----------
function drawMap() {
  const cols = innerWidth < 560 ? 5 : 9, next = nextStop(), done = STOPS.filter(isDone).length;
  const cell = i => { const r = Math.floor(i / cols), c = i % cols; return { r, c: r % 2 ? cols - 1 - c : c }; };
  let head = -1; while (head + 1 < STOPS.length && isDone(STOPS[head + 1])) head++;
  const board = STOPS.map((s, i) => {
    const p = cell(i), q = cell(i + 1), link = isDone(s) && STOPS[i + 1] && isDone(STOPS[i + 1]) ? (q.r > p.r ? 'v' : q.c > p.c ? 'r' : 'l') : '';
    const cls = [isDone(s) && 'done', link, s.isBoss && 'boss', s === next && 'now', !stopOpen(s) && 'locked'].filter(Boolean).join(' ');
    return `<a href="#${s.id}" class="${cls}" style="grid-area:${p.r + 1}/${p.c + 1}" title="${esc(s.name)}" aria-label="${esc(s.name)}${isDone(s) ? ', done' : ''}">${s.isBoss ? sprite(s.sprite) : s === next ? sprite('apple') : ''}${i === head && !s.isBoss ? '<span class="eyes"><i></i><i></i></span>' : ''}</a>`;
  }).join('');
  const d = dayNow(), upTo = STOPS.filter(s => WORLDS[s.w].day <= Math.min(d, 3)), left = upTo.filter(s => !isDone(s)).length;
  const pace = done === STOPS.length ? 'Finished. All seven bosses are down.' : !S.start ? 'The clock starts with your first lesson.' : d > 3 ? `Day ${d}. ${left} stops to go. Finishing late beats rushing.` : left ? `Day ${d} of 3. ${left} stops left to stay on schedule.` : `Day ${d} of 3. You are done for today, or ahead if you keep going.`;
  const names = { 1: 'Python basics', 2: 'Real programs', 3: 'Data and charts' };
  $('map').innerHTML = `
  <div class="hero"><div>
    <h1>Python in three days, one bite at a time</h1>
    <p style="margin-top:14px">Learn a little, then code it yourself. Every world ends with a boss that only falls if you can combine what you know.</p>
    ${next ? `<a class="next" href="#${next.id}">${done ? 'Continue' : 'Start here'}<b>${esc(next.name)}</b></a>` : ''}
    <div class="stats"><div><b>${xp()}</b><span>XP</span></div><div><b>${rank()}</b><span>rank</span></div><div><b>${STOPS.filter(s => s.isBoss && isDone(s)).length} of 7</b><span>bosses beaten</span></div></div>
    <p style="margin:16px 0 0">${pace}</p>
  </div><nav id="board" aria-label="All lessons" style="--cols:${cols}">${board}</nav></div>
  ${[1, 2, 3].map(n => `<section class="day"><header><h2>Day ${n}: ${names[n]}</h2><span>${STOPS.filter(s => WORLDS[s.w].day === n && isDone(s)).length} of ${STOPS.filter(s => WORLDS[s.w].day === n).length} done</span></header><div class="worlds">${WORLDS.map((w, wi) => w.day !== n ? '' : `
    <article class="world${worldOpen(wi) ? '' : ' locked'}"><h3>${w.name}</h3><p>${worldOpen(wi) ? w.blurb : `Beat ${WORLDS[wi - 1].boss.name} to unlock.`}</p><ol>
    ${w.items.map(s => `<li class="${isDone(s) ? 'done' : ''}"><a href="#${s.id}"><span class="tick"></span>${esc(s.name)}</a></li>`).join('')}
    <li class="bossrow ${isDone(w.boss) ? 'done' : ''}"><a href="#${w.boss.id}">${sprite(w.boss.sprite)}${w.boss.name}<small>${isDone(w.boss) ? 'beaten' : 'boss'}</small></a></li></ol></article>`).join('')}</div></section>`).join('')}
  <div class="foot"><p>${saveOk ? 'Progress is saved in this browser only. Copy a backup to move to another device.' : 'This browser is blocking storage, so progress will be lost when you close the page. Copy a backup.'}</p>
    <button id="m-sand">Sandbox</button><button id="m-back">Backup</button><button id="m-open">${S.open ? 'Lock worlds again' : 'Unlock everything'}</button><button id="m-wipe">Reset</button></div>`;
  $('m-sand').onclick = () => location.hash = 'sandbox';
  $('m-open').onclick = () => { S.open = !S.open; save(); drawMap(); };
  $('m-back').onclick = backup; $('m-wipe').onclick = wipe;
}
function backup() {
  const d = $('dlg');
  d.innerHTML = `<h2>Backup</h2><p>Copy this text somewhere safe. On another device, paste it here and press Restore.</p><textarea id="bk" aria-label="Backup text"></textarea><p id="bkmsg" role="status"></p><div class="row"><button class="go" id="bkc">Copy</button><button id="bkr">Restore</button><button class="quiet" id="bkx">Close</button></div>`;
  $('bk').value = JSON.stringify(S);
  $('bkc').onclick = () => navigator.clipboard.writeText($('bk').value).then(() => $('bkmsg').textContent = 'Copied.', () => { $('bk').select(); $('bkmsg').textContent = 'Press Ctrl or Cmd + C to copy.'; });
  $('bkr').onclick = () => { try { const v = JSON.parse($('bk').value); if (typeof v.done !== 'object' || !v.done) throw 0; S = { ...blank(), ...v }; save(); d.close(); drawTop(); drawMap(); } catch { $('bkmsg').textContent = 'That is not a backup from this app. Nothing was changed.'; } };
  $('bkx').onclick = () => d.close(); d.showModal();
}
function wipe() {
  const d = $('dlg');
  d.innerHTML = `<h2>Reset everything?</h2><p>This deletes your progress, XP and saved code. It cannot be undone.</p><div class="row"><button class="go" id="wy">Delete it all</button><button id="wn">Keep it</button></div>`;
  $('wy').onclick = () => { S = blank(); save(); d.close(); drawTop(); drawMap(); }; $('wn').onclick = () => d.close(); d.showModal();
}

// ---------- editor ----------
let ed, mark = null, cur = null, loading = false;
if (window.CodeMirror) {
  const cm = CodeMirror($('editor'), { mode: 'python', lineNumbers: true, indentUnit: 4, lineWrapping: true, autoCloseBrackets: true,
    extraKeys: { Tab: c => c.somethingSelected() ? c.indentSelection('add') : c.replaceSelection('    '), 'Shift-Tab': 'indentLess', 'Ctrl-Enter': () => run(false), 'Cmd-Enter': () => run(false), 'Shift-Ctrl-Enter': () => run(true), 'Shift-Cmd-Enter': () => run(true) } });
  cm.getInputField().setAttribute('aria-label', 'Code editor');
  ed = { get: () => cm.getValue(), set: v => { cm.setValue(v); cm.clearHistory(); setTimeout(() => cm.refresh()); },
    mark(n, cls) { this.clear(); if (n && n <= cm.lineCount()) { mark = [n - 1, cls]; cm.addLineClass(n - 1, 'background', cls); cm.scrollIntoView({ line: n - 1, ch: 0 }, 40); } },
    clear() { if (mark) cm.removeLineClass(mark[0], 'background', mark[1]); mark = null; }, on: f => cm.on('change', f), focus: () => cm.focus() };
} else {
  const ta = el('textarea'); ta.spellcheck = false; ta.setAttribute('aria-label', 'Code editor'); $('editor').append(ta);
  ed = { get: () => ta.value, set: v => ta.value = v, mark() {}, clear() {}, on: f => ta.addEventListener('input', f), focus: () => ta.focus() };
}
ed.on(() => { ed.clear(); if (cur && !loading) { S.draft[cur.id] = ed.get(); save(); } });

const paint = (code, box) => code.split('\n').forEach(l => { const s = el('span', 'ln'); if (window.CodeMirror?.runMode) CodeMirror.runMode(l, 'python', s); else s.textContent = l; box.append(s); });
function example(code, runnable) {
  const d = el('div', 'ex'), pre = el('pre'); paint(code, pre); d.append(pre);
  if (runnable) { const b = el('button', '', 'Run'); b.onclick = () => run(false, { code, pre }); d.append(b); }
  return d;
}

// ---------- lesson view ----------
const SANDBOX = { id: 'sandbox', name: 'Sandbox', steps: [T`Free play. Nothing is marked here. \`coffee.csv\`, \`gym.csv\` and \`orders.csv\` are ready to load with pandas.`], sandbox: true, w: 0,
  task: { start: '', files: { 'coffee.csv': COFFEE, 'gym.csv': GYM, 'orders.csv': ORDERS } } };

function openStop(s) {
  cur = s; loading = true; ed.set(S.draft[s.id] ?? s.task.start); loading = false; ed.clear();
  $('check').hidden = !!s.sandbox; $('check').textContent = s.isBoss ? 'Attack' : 'Check';
  clearTerm(); hideSteps(); $('charts').textContent = 'Charts you draw appear here.'; tab('term');
  if (s.w >= 5 || s.sandbox) Py.call('packs');
  drawTeach(); $('teach').scrollTop = 0; scrollTo(0, 0);
}

function drawTeach() {
  const s = cur, box = $('teach'), w = WORLDS[s.w]; box.innerHTML = '';
  if (!s.sandbox) box.append(el('div', 'crumb', s.isBoss ? `${w.name}, boss fight` : `${w.name}, lesson ${w.items.indexOf(byId[s.id]) + 1} of ${w.items.length}`));
  box.append(el('h1', '', s.name));
  if (s.isBoss) return drawBoss(box);
  // One idea at a time: "Got it" or a quiz answer opens the next piece.
  const upto = s.sandbox || isDone(s) ? s.steps.length : (S.step[s.id] || 0);
  let i = 0;
  const piece = st => {
    if (typeof st === 'string') { const p = el('p'); p.innerHTML = md(st); box.append(p); }
    else if (st.c) box.append(example(st.c, true));
    else quiz(st, box);
  };
  // Text and the example that follows it belong together.
  while (i < s.steps.length) {
    if (i > upto) break;
    piece(s.steps[i]); i++;
    while (i < s.steps.length && s.steps[i].c) { piece(s.steps[i]); i++; }
    if (i > upto && i < s.steps.length && !s.steps[i - 1].q) {
      const at = i, b = el('button', '', 'Got it, next'); b.id = 'more';
      b.onclick = () => { S.step[s.id] = at; save(); advance(); }; box.append(b); return;
    }
  }
  const last = s.steps.at(-1);
  if (!s.sandbox && (S.quiz[s.id] !== undefined || isDone(s) || !last.q)) drawTask(box);
}
function advance() {
  const n = $('teach').children.length; drawTeach();
  $('teach').children[Math.min(n - 1, $('teach').children.length - 1)]?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
}
function quiz(st, box) {
  const d = el('div', 'quiz'), known = S.quiz[cur.id] !== undefined; d.append(el('h3', '', st.q));
  if (st.code) d.append(example(st.code, false));
  const o = el('div', 'opts'), why = el('p', 'why'); why.setAttribute('role', 'status'); let first = true;
  const settle = () => { [...o.children].forEach((b, i) => { b.disabled = true; if (i === st.a) b.className = 'right'; }); why.textContent = st.w; };
  st.o.forEach((t, i) => { const b = el('button', '', t); b.onclick = () => {
    if (i === st.a) { S.quiz[cur.id] = first ? 1 : 0; S.start ??= Date.now(); save(); advance(); }
    else { first = false; b.className = 'wrong'; b.disabled = true; why.textContent = 'Not that one. Read the code line by line, as Python would, and try again.'; }
  }; o.append(b); });
  d.append(o, why); if (known || isDone(cur)) settle(); box.append(d);
}

const list = (checks, res) => { const u = el('ul', 'checks'); u.id = 'checks'; checks.forEach(([label], i) => { const r = res?.[i], li = el('li', r ? (r.ok ? 'ok' : 'no') : '', label); if (r && !r.ok) li.append(el('small', '', r.msg)); u.append(li); }); return u; };
function brief(t, title) {
  const d = el('div', 'task'); d.append(el('h2', '', title)); const p = el('p'); p.innerHTML = md(t.do); d.append(p);
  if (t.inputs) d.append(el('p', '', `Run asks you the questions. ${cur.isBoss ? 'Attack' : 'Check'} types its own answers, in order.`));
  return d;
}
function hints(d) {
  const s = cur, used = S.hints[s.id] || 0, all = s.task.hints, r = el('div', 'row');
  all.slice(0, used).forEach(h => { const p = el('p', 'hint'); p.innerHTML = md(h); d.append(p); });
  if (isDone(s)) return;
  const wait = s.isBoss && (S.tries[s.id] || 0) < 2;
  if (used < all.length) { const b = el('button', '', wait ? 'Hints open after 2 attacks' : s.isBoss ? 'Hint (costs 20 XP)' : 'Hint (costs 5 XP)'); b.disabled = wait; b.onclick = () => { S.hints[s.id] = used + 1; save(); drawTeach(); }; r.append(b); }
  else if (!s.isBoss) { const b = el('button', '', 'Show a solution'); b.onclick = () => { S.hints[s.id] = all.length + 1; save(); drawTeach(); }; if (used === all.length) r.append(b); }
  d.append(r);
  if (used > all.length) { d.append(el('p', 'hint', 'Read it, then type it in yourself. Typing is how it sticks.'), example(s.task.sol, false)); }
}
function drawTask(box, res) {
  const d = brief(cur.task, 'Your turn'); d.append(list(cur.task.checks, res)); hints(d); box.append(d);
  if (isDone(cur)) box.append(win());
}
function drawBoss(box, res) {
  const s = cur, a = el('div', 'arena'), n = s.task.checks.length, dead = isDone(s); a.id = 'arena';
  a.innerHTML = `${sprite(s.sprite)}<div><p style="margin:0">${esc(s.line)}</p><div class="hp" role="img" aria-label="Boss health">${'<i></i>'.repeat(n)}</div></div>`;
  box.append(a); setHp(dead ? 0 : n); if (dead) a.classList.add('dead');
  const d = brief(s.task, 'How to win'); d.append(el('p', '', 'Each test you pass takes a chunk off its health. Pass them all in one attack to win.'), list(s.task.checks, res)); hints(d); box.append(d);
  if (dead) box.append(win());
}
const setHp = n => document.querySelectorAll('.hp i').forEach((i, k) => i.classList.toggle('gone', k >= n));
function win() {
  const s = cur, d = el('div', 'win'), nx = STOPS[s.i + 1]; d.id = 'win';
  d.append(el('h2', '', s.isBoss ? `${s.name} is down` : 'Solved'), el('p', '', s.id === 'b7' ? `That is the whole course. ${xp()} XP, rank ${rank()}. Now pick a file of your own data and ask it a question.` : `+${S.done[s.id]} XP. You have ${xp()}, rank ${rank()}.`));
  const r = el('div', 'row');
  if (nx) { const b = el('button', 'go', nx.isBoss ? `Fight ${nx.name}` : `Next: ${nx.name}`); b.onclick = () => location.hash = nx.id; r.append(b); }
  const c = el('button', '', 'Compare solutions'); c.onclick = () => { c.disabled = true; d.append(example(s.task.sol, false)); }; r.append(c); d.append(r); return d;
}

// ---------- terminal ----------
const log = $('log'), cmd = $('cmd'), form = $('line');
let hist = [], hpos = 0, more = '', asking = null, busy = false, runNo = 0;
const say = (cls, text) => { const d = el('div', cls, text); log.append(d); $('term').scrollTop = 1e9; return d; };
function clearTerm() { log.innerHTML = ''; more = ''; endAsk(); if (cur) say('cmd', 'Output appears here. You can also type Python at the >>> prompt and press Enter.'); }
function endAsk() { asking = null; form.classList.remove('asking'); $('ps').textContent = '>>>'; }
function tab(t) { document.querySelectorAll('[data-t]').forEach(b => b.classList.toggle('on', b.dataset.t === t)); $('term').hidden = t !== 'term'; $('charts').hidden = t !== 'charts'; }
document.querySelectorAll('[data-t]').forEach(b => b.onclick = () => tab(b.dataset.t));
function show(r, into) {
  // Consecutive chunks flow into one block, so a typed answer sits right after its prompt.
  const d = el('div'); r.chunks.forEach(([k, t]) => d.append(el('span', k === 'in' ? 'in' : k === 'err' ? 'err' : '', t)));
  const txt = d.textContent; if (/\n.{40,}/.test(txt) && / {3,}/.test(txt)) d.className = 'wide';
  if (txt.endsWith('\n')) { const l = d.lastChild; l.textContent = l.textContent.slice(0, -1); }
  if (txt) into.append(d);
  if (r.error) { const e = r.error; into.append(el('div', 'err', `${e.line ? `Line ${e.line}: ` : ''}${e.type}: ${e.msg}`)); if (e.meaning) into.append(el('div', 'tip', e.meaning)); }
  if (r.pngs?.length) { $('charts').innerHTML = ''; r.pngs.forEach(p => { const i = el('img'); i.src = 'data:image/png;base64,' + p; i.alt = 'The chart your code drew'; $('charts').append(i); }); into.append(el('div', 'good', r.pngs.length > 1 ? `${r.pngs.length} charts drawn, see the Charts tab.` : 'Chart drawn, see the Charts tab.')); tab('charts'); }
  $('term').scrollTop = 1e9;
}
function setBusy(b) { busy = b; $('run').textContent = b ? 'Stop' : 'Run'; $('check').disabled = b; }

async function run(checking, ex) {
  if (busy) return;
  endAsk(); more = ''; hideSteps(); ed.clear(); tab('term');
  const s = cur, src = ex ? ex.code : ed.get(), no = ++runNo;
  if (innerWidth <= 860 && (ex || !checking)) $('tabs').scrollIntoView({ behavior: 'smooth' });
  if (!src.trim() && !ex) return void say('tip', 'The editor is empty. Write some code first.');
  say('cmd', ex ? '$ python example.py' : '$ python main.py');
  const block = say(''), seed = Math.floor(Math.random() * 1e9), inputs = checking ? [...(s.task.inputs || [])] : [];
  // input(): Python stops at the question, we ask, then replay with the answer (same random seed).
  while (true) {
    setBusy(true); const slow = setTimeout(() => { if (Py.state !== 'ready') block.textContent = 'Getting Python ready...'; }, 250);
    const r = await Py.call('run', { src, inputs, seed, files: s.task.files, checks: checking ? s.task.checks : null });
    clearTimeout(slow); setBusy(false);
    if (cur !== s || no !== runNo) return;
    block.innerHTML = ''; show(r, block);
    if (r.stopped) return void block.append(el('div', 'tip', 'Stopped. Python has restarted.'));
    if (r.need != null && !checking) {
      form.classList.add('asking'); $('ps').textContent = '?'; cmd.focus({ preventScroll: innerWidth <= 860 });
      const a = await new Promise(res => asking = res); if (a === null || no !== runNo) return; inputs.push(a); continue;
    }
    if (r.steps?.length) armSteps(r.steps, ex?.pre);
    if (!ex && r.error?.line) ed.mark(r.error.line, 'badline');
    if (checking) judge(r);
    return;
  }
}
function judge(r) {
  const s = cur, cs = s.task.checks;
  let res = r.checks;
  if (!res) { const msg = r.need != null ? 'Your program asks more questions than expected.' : 'Your program crashed before it could be tested. The terminal shows why.'; res = cs.map((_, i) => ({ ok: false, msg: i ? '' : msg })); }
  const ok = res.filter(c => c.ok).length, all = ok === cs.length, was = isDone(s);
  S.tries[s.id] = (S.tries[s.id] || 0) + 1; S.start ??= Date.now();
  if (all && !was) { const h = S.hints[s.id] || 0; S.done[s.id] = s.isBoss ? 150 - 20 * h : h > s.task.hints.length ? 5 : 30 - 5 * h; }
  // Passing the task early counts as knowing the lesson.
  save(); drawTop();
  say(all ? 'good' : 'tip', all ? (s.isBoss ? 'Final blow. The boss is down!' : 'All checks passed.') : s.isBoss ? `${ok} of ${cs.length} hits landed.` : `${ok} of ${cs.length} checks passed. The task card says what is missing.`);
  const top = $('teach').scrollTop; drawTeach();
  if (!$('checks')) { const t = brief(s.task, 'Your turn'); t.append(list(cs, res)); $('teach').append(t); }
  else $('checks').replaceWith(list(cs, res));
  $('teach').scrollTop = top;
  if (s.isBoss) { setHp(cs.length - ok); if (ok) $('arena').classList.add('hit'); }
  ($('win') && all ? $('win') : document.querySelector('#checks .no') || $('checks')).scrollIntoView({ block: s.isBoss && !all ? 'nearest' : 'center', behavior: 'smooth' });
}

form.onsubmit = async e => {
  e.preventDefault(); const v = cmd.value;
  if (asking) { cmd.value = ''; const f = asking; endAsk(); return f(v); }
  if (busy) return;
  cmd.value = ''; if (v.trim()) { hist.push(v); hpos = hist.length; }
  say('cmd', `${more ? '...' : '>>>'} ${v}`);
  if (!more) {
    const c = v.trim();
    if (!c) return;
    if (c === 'clear') return clearTerm();
    if (/^python3?(\s+main\.py)?$/.test(c)) return run(false);
    if (c === 'help') return say('', 'Type any Python and press Enter. After a run, your variables and functions are still here.\nclear          empty the terminal\npython main.py run the editor');
  }
  // A block such as a loop ends with an empty line, as in the real Python prompt.
  const src = more ? more + '\n' + v : v; setBusy(true);
  const r = await Py.call('repl', { src }); setBusy(false);
  if (r.more) { more = src; $('ps').textContent = '...'; return; }
  more = ''; $('ps').textContent = '>>>'; const b = say(''); r.stopped ? b.append(el('div', 'tip', 'Stopped. Python has restarted.')) : show(r, b); cmd.focus();
};
cmd.onkeydown = e => {
  if (e.key === 'ArrowUp' && hpos > 0) { cmd.value = hist[--hpos]; e.preventDefault(); }
  else if (e.key === 'ArrowDown' && hpos < hist.length) { cmd.value = hist[++hpos] || ''; e.preventDefault(); }
  else if (e.key === 'c' && e.ctrlKey && !getSelection().toString()) { if (busy) Py.stop(); else if (asking) { const f = asking; endAsk(); f(null); say('tip', 'Stopped.'); } else { more = ''; cmd.value = ''; $('ps').textContent = '>>>'; } }
};
$('term').onclick = () => { if (!getSelection().toString()) cmd.focus({ preventScroll: true }); };

// ---------- step through ----------
let steps = [], target = null, at = 0;
function armSteps(s, pre) { steps = s; target = pre || null; $('stepbtn').disabled = false; }
function light(n) { document.querySelectorAll('.ln.lit').forEach(e => e.classList.remove('lit')); if (target) target.children[n - 1]?.classList.add('lit'); else ed.mark(n, 'lit'); }
function hideSteps() { $('stepper').hidden = true; $('stepbtn').disabled = true; document.querySelectorAll('.ln.lit').forEach(e => e.classList.remove('lit')); }
function drawStep() {
  const [line, vars, fn] = steps[at], old = at ? steps[at - 1][1] : {}; light(line);
  $('st-n').textContent = line ? `Next: line ${line}${fn ? `, inside ${fn}` : ''}` : 'Finished'; $('st-r').value = at; $('st-b').disabled = !at; $('st-f').disabled = at === steps.length - 1;
  const v = $('st-v'); v.innerHTML = ''; const k = Object.entries(vars);
  if (!k.length) v.append(el('span', '', 'no variables yet')); k.forEach(([n, x]) => v.append(el('span', old[n] !== x ? 'new' : '', `${n} = ${x}`)));
}
$('stepbtn').onclick = () => {
  const p = $('stepper'); if (!p.hidden) { p.hidden = true; light(0); return; }
  p.hidden = false; at = 0;
  p.innerHTML = `<div class="row"><button id="st-b" aria-label="Back one step">Back</button><button id="st-f" class="go">Next</button><input id="st-r" type="range" min="0" max="${steps.length - 1}" aria-label="Step"><span id="st-n"></span></div><div class="vars" id="st-v"></div>`;
  $('st-b').onclick = () => { at--; drawStep(); }; $('st-f').onclick = () => { at++; drawStep(); }; $('st-r').oninput = e => { at = +e.target.value; drawStep(); }; drawStep();
};

// ---------- wiring ----------
$('run').onclick = () => busy ? Py.stop() : run(false);
$('check').onclick = () => run(true);
$('clear').onclick = clearTerm;
$('reset').onclick = () => { loading = true; ed.set(cur.task.start); loading = false; delete S.draft[cur.id]; save(); hideSteps(); ed.focus(); };
Py.listeners.push(s => { const p = $('py'); p.className = s; p.textContent = { loading: 'Python is loading', packs: 'Loading pandas', ready: 'Python ready', dead: 'Python could not load. Check your connection and reload.' }[s]; if (s === 'dead') p.title = p.textContent; });
function route() {
  const id = location.hash.slice(1), s = id === 'sandbox' ? SANDBOX : byId[id]; runNo++; if (asking) { const f = asking; endAsk(); f(null); }
  if (busy) Py.stop(), setBusy(false);
  if (s && (s.sandbox || stopOpen(s))) { $('map').hidden = true; $('play').hidden = false; document.title = `${s.name} | Snake charmer`; openStop(s); }
  else { cur = null; $('play').hidden = true; $('map').hidden = false; document.title = 'Snake charmer'; drawMap(); scrollTo(0, 0); if (s) { const d = $('dlg'); d.innerHTML = `<h2>${esc(s.name)} is locked</h2><p>Beat ${esc(WORLDS[s.w - 1].boss.name)} first. Already know this? Fight the boss of your current world straight away to skip ahead.</p><div class="row"><button class="go" id="lk">OK</button></div>`; $('lk').onclick = () => d.close(); d.showModal(); history.replaceState(null, '', '#map'); } }
  drawTop();
}
let rz; addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => { if (!cur) drawMap(); }, 150); });
addEventListener('hashchange', route);
Py.start(); route();
}
