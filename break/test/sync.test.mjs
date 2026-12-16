/* node --test break/test/ */
import test from 'node:test';
import assert from 'node:assert/strict';
import { mergeDoc, mergeInk, inkCovers } from '../merge.mjs';
import { handleBreakSync } from '../../netlify/lib/break-sync.mjs';
import { memoryStore } from './memory-store.mjs';

const KEY = 'a'.repeat(64);
const req = (method, q, body, key = KEY) => new Request(`https://x.test/api/break?${q}`, {
  method,
  headers: { 'x-sync-key': key, 'content-type': 'application/json' },
  body: body === undefined ? undefined : JSON.stringify(body)
});

test('newer record wins, untouched records survive', () => {
  const a = { records: { s: { u: 5, e: 'A' }, only_a: { u: 1, e: 'x' } } };
  const b = { records: { s: { u: 9, e: 'B' }, only_b: { u: 1, e: 'y' } } };
  const m = mergeDoc(a, b);
  assert.equal(m.records.s.e, 'B');
  assert.ok(m.records.only_a && m.records.only_b);
  assert.equal(mergeDoc(b, a).records.s.e, 'B');
});

test('ties converge to the same record whichever side merges first', () => {
  const a = { records: { s: { u: 5, e: 'A' } } };
  const b = { records: { s: { u: 5, e: 'B' } } };
  assert.deepEqual(mergeDoc(a, b), mergeDoc(b, a));
});

test('ink merges as a union and tombstones win', () => {
  const phone = { h: 400, s: { p1: { e: '1' }, both: { e: 'b' } }, m: {}, x: {} };
  const laptop = { h: 700, s: { l1: { e: '2' } }, m: { k: { e: 'mk' } }, x: { both: 1 } };
  const m = mergeInk(phone, laptop);
  assert.deepEqual(Object.keys(m.s).sort(), ['l1', 'p1']);
  assert.equal(m.h, 700);
  assert.ok(m.x.both);
  assert.ok(m.m.k);
  assert.deepEqual(mergeInk(laptop, phone), m);
  assert.ok(inkCovers(m, phone));
  assert.ok(!inkCovers(phone, laptop));
});

test('merge ignores junk', () => {
  assert.deepEqual(mergeDoc(null, { records: { a: 3, b: null, c: { u: 1 } } }).records, { c: { u: 1 } });
  assert.deepEqual(mergeInk(undefined, { s: { a: 'str' }, x: [] }), { h: 0, s: {}, m: {}, x: {} });
});

test('server rejects a bad key and unknown operations', async () => {
  const store = memoryStore();
  assert.equal((await handleBreakSync(req('GET', 'op=doc', undefined, 'nope'), store)).status, 400);
  assert.equal((await handleBreakSync(req('GET', 'op=zzz'), store)).status, 404);
  assert.equal((await handleBreakSync(req('GET', 'op=ink&id=../etc'), store)).status, 400);
});

test('doc round trip merges on the server', async () => {
  const store = memoryStore();
  let r = await (await handleBreakSync(req('GET', 'op=doc'), store)).json();
  assert.equal(r.doc, null);
  await handleBreakSync(req('PUT', 'op=doc', { records: { a: { u: 1, e: 'one' } } }), store);
  r = await (await handleBreakSync(req('PUT', 'op=doc', { records: { b: { u: 2, e: 'two' } } }), store)).json();
  assert.deepEqual(Object.keys(r.doc.records).sort(), ['a', 'b']);
  r = await (await handleBreakSync(req('PUT', 'op=doc', { records: { a: { u: 0, e: 'stale' } } }), store)).json();
  assert.equal(r.doc.records.a.e, 'one');
  assert.equal((await handleBreakSync(req('PUT', 'op=doc', { nope: 1 }), store)).status, 400);
});

test('ink versions only move forward and appear in the index', async () => {
  const store = memoryStore();
  let t = 1000;
  const now = () => t;
  const a = await (await handleBreakSync(req('PUT', 'op=ink&id=d.2026-12-20.dump', { h: 500, s: { s1: { e: 'x' } }, m: {}, x: {} }), store, now)).json();
  const b = await (await handleBreakSync(req('PUT', 'op=ink&id=d.2026-12-20.dump', { h: 500, s: { s2: { e: 'y' } }, m: {}, x: { s1: 1 } }), store, now)).json();
  assert.equal(a.v, 1000);
  assert.equal(b.v, 1001, 'same millisecond still bumps the version');
  assert.deepEqual(Object.keys(b.ink.s), ['s2']);
  const d = await (await handleBreakSync(req('GET', 'op=doc'), store)).json();
  assert.equal(d.idx['d.2026-12-20.dump'], 1001);
  const g = await (await handleBreakSync(req('GET', 'op=ink&id=d.2026-12-20.dump'), store)).json();
  assert.deepEqual(g.ink, b.ink);
});

test('another key sees nothing; delete removes everything under a key', async () => {
  const store = memoryStore();
  await handleBreakSync(req('PUT', 'op=doc', { records: { a: { u: 1, e: 'one' } } }), store);
  await handleBreakSync(req('PUT', 'op=ink&id=park', { h: 1, s: {}, m: {}, x: {} }), store);
  const other = await (await handleBreakSync(req('GET', 'op=doc', undefined, 'b'.repeat(64)), store)).json();
  assert.equal(other.doc, null);
  const del = await (await handleBreakSync(req('DELETE', 'op=all'), store)).json();
  assert.equal(del.deleted, 3);
  assert.equal(store._map.size, 0);
});

test('oversized payloads are refused', async () => {
  const store = memoryStore();
  const big = { records: { a: { u: 1, e: 'x'.repeat(1_100_000) } } };
  assert.equal((await handleBreakSync(req('PUT', 'op=doc', big), store)).status, 413);
});
