/* Request handling for /api/break (the break notebook's sync), kept apart
 * from the Netlify wrapper so it can be exercised against an in-memory store.
 *
 * Same credential model as /api/sync: the browser stretches a passphrase with
 * PBKDF2 and sends only the 64-hex result. Whoever holds it can read and write
 * that notebook; the server learns nothing about who you are.
 *
 * Layout in the store, all under the key:
 *   <key>/doc          structured records, merged per record (newest wins)
 *   <key>/ink/<id>     one drawing surface, merged as a union of strokes
 *   <key>/idx          { <ink id>: version } so a device can tell which
 *                      drawings changed without downloading all of them
 *
 * Ink is stored per surface rather than inside the document because a month
 * of handwriting runs to megabytes, and re-sending all of it on every check-in
 * would make the phone slow on mobile data.
 *
 * `store` needs get(key, {type:'json'}), setJSON(key, value), delete(key) and
 * list({prefix}) -> {blobs:[{key}]}: the @netlify/blobs store API.
 */
import { mergeDoc, mergeInk, INK_ID_RE } from '../../break/merge.mjs';

const KEY_RE = /^[a-f0-9]{64}$/;
const MAX_DOC = 1_000_000;
const MAX_INK = 3_000_000;
const MAX_INKS = 4000;

const json = (body, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: {
      'content-type': 'application/json',
      'cache-control': 'no-store',
      'x-content-type-options': 'nosniff'
    }
  });

async function readBody(req, limit) {
  const raw = await req.text();
  if (raw.length > limit) return { error: json({ error: 'Payload too large.' }, 413) };
  try { return { value: JSON.parse(raw) }; }
  catch { return { error: json({ error: 'Body is not valid JSON.' }, 400) }; }
}

export async function handleBreakSync(req, store, now = Date.now) {
  const key = req.headers.get('x-sync-key') || '';
  if (!KEY_RE.test(key)) return json({ error: 'Bad or missing sync key.' }, 400);

  const url = new URL(req.url);
  const op = url.searchParams.get('op');
  const docKey = `${key}/doc`;
  const idxKey = `${key}/idx`;
  const readIdx = async () => (await store.get(idxKey, { type: 'json' })) || {};

  if (op === 'doc') {
    if (req.method === 'GET') {
      const [doc, idx] = await Promise.all([store.get(docKey, { type: 'json' }), readIdx()]);
      return json({ doc: doc ?? null, idx });
    }
    if (req.method === 'PUT') {
      const body = await readBody(req, MAX_DOC);
      if (body.error) return body.error;
      const doc = body.value;
      if (!doc || typeof doc !== 'object' || !doc.records || typeof doc.records !== 'object') {
        return json({ error: 'Not a notebook document.' }, 400);
      }
      const merged = mergeDoc(await store.get(docKey, { type: 'json' }), doc);
      if (JSON.stringify(merged).length > MAX_DOC) return json({ error: 'Payload too large.' }, 413);
      await store.setJSON(docKey, merged);
      return json({ doc: merged, idx: await readIdx() });
    }
  }

  if (op === 'ink') {
    const id = url.searchParams.get('id') || '';
    if (!INK_ID_RE.test(id)) return json({ error: 'Bad drawing id.' }, 400);
    const inkKey = `${key}/ink/${id}`;

    if (req.method === 'GET') {
      const [ink, idx] = await Promise.all([store.get(inkKey, { type: 'json' }), readIdx()]);
      return json({ ink: ink ?? null, v: idx[id] || 0 });
    }
    if (req.method === 'PUT') {
      const body = await readBody(req, MAX_INK);
      if (body.error) return body.error;
      const merged = mergeInk(await store.get(inkKey, { type: 'json' }), body.value);
      if (JSON.stringify(merged).length > MAX_INK) return json({ error: 'Drawing too large.' }, 413);
      const idx = await readIdx();
      if (!(id in idx) && Object.keys(idx).length >= MAX_INKS) return json({ error: 'Too many drawings.' }, 413);
      // Strictly increasing per drawing, even if two writes share a millisecond.
      const v = Math.max(now(), (idx[id] || 0) + 1);
      await store.setJSON(inkKey, merged);
      idx[id] = v;
      await store.setJSON(idxKey, idx);
      return json({ ink: merged, v });
    }
  }

  if (op === 'all' && req.method === 'DELETE') {
    const { blobs } = await store.list({ prefix: `${key}/` });
    await Promise.all(blobs.map(b => store.delete(b.key)));
    return json({ ok: true, deleted: blobs.length });
  }

  return json({ error: 'Unknown operation.' }, 404);
}
