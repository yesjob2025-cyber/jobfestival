// 가짜 Supabase — 'plans' 한 줄을 메모리에 두고 여러 앱(기기)이 함께 쓰게 한다.
// 서버 jsonb 처럼 객체 키 순서를 바꿔 저장하고, update 의 updated_at 조건도 흉내 낸다.
const sortKeys = x => Array.isArray(x) ? x.map(sortKeys)
  : (x && typeof x === 'object') ? Object.keys(x).sort().reverse().reduce((o, k) => (o[k] = sortKeys(x[k]), o), {}) : x;
const copy = x => x === undefined ? undefined : JSON.parse(JSON.stringify(x));

function createServer(initial) {
  const server = { row: initial ? { data: sortKeys(copy(initial)), updated_at: '2026-01-01T00:00:00.000Z' } : null,
    writes: 0, onGet: null };
  server.client = () => ({
    auth: {
      getSession: async () => ({ data: { session: { user: { id: 'u1', email: 'funnyrak@test' } } } }),
      onAuthStateChange() {}, signOut: async () => ({})
    },
    from: () => {
      const f = { filters: [], op: 'select', vals: null };
      const run = async () => {
        if (f.op === 'select') {
          const out = server.row ? copy(server.row) : null;
          server.gets = (server.gets || 0) + 1; server.lastCols = f.cols;
          if (f.cols === 'updated_at') return { data: out && { updated_at: out.updated_at }, error: null };
          if (server.onGet) { const h = server.onGet; server.onGet = null; h(); }
          return { data: out, error: null };
        }
        if (f.op === 'upsert') {
          server.row = { data: sortKeys(copy(f.vals.data)), updated_at: f.vals.updated_at }; server.writes++;
          return { data: null, error: null };
        }
        // update
        const ok = server.row && f.filters.every(([k, v]) => k === 'user_id' || (server.row[k] === v));
        if (!ok) return { data: [], error: null };
        server.row = { data: sortKeys(copy(f.vals.data)), updated_at: f.vals.updated_at }; server.writes++;
        return { data: [{ updated_at: f.vals.updated_at }], error: null };
      };
      Object.assign(f, {
        select(c) { if (f.op === 'select') f.cols = c; return f; },
        eq(k, v) { f.filters.push([k, v]); return f; },
        is(k, v) { f.filters.push([k, v]); return f; },
        maybeSingle: run,
        upsert(vals) { f.op = 'upsert'; f.vals = vals; return run(); },
        update(vals) { f.op = 'update'; f.vals = vals; return f; },
        then(res, rej) { return run().then(res, rej); }
      });
      return f;
    }
  });
  return server;
}

module.exports = { createServer };
