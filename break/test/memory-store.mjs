/* The slice of the @netlify/blobs store API that ../../netlify/lib/break-sync.mjs
 * uses, kept in memory. Used by the tests and by ../dev-server.mjs. */
export function memoryStore() {
  const m = new Map();
  return {
    async get(key, opts) {
      if (!m.has(key)) return null;
      const v = m.get(key);
      return opts && opts.type === 'json' ? JSON.parse(v) : v;
    },
    async setJSON(key, value) { m.set(key, JSON.stringify(value)); },
    async delete(key) { m.delete(key); },
    async list({ prefix = '' } = {}) {
      return { blobs: [...m.keys()].filter(k => k.startsWith(prefix)).map(key => ({ key, etag: '' })) };
    },
    _map: m
  };
}
