// Keeps everything in memory, for the local server and tests. add and push must be atomic in any store that replaces it.
export function memoryStore() {
  const m = new Map();
  return {
    get: async (k) => structuredClone(m.get(k)),
    set: async (k, v) => void m.set(k, structuredClone(v)),
    add: async (k) => { m.set(k, (m.get(k) || 0) + 1); return m.get(k); },
    push: async (k, v) => void m.set(k, [...(m.get(k) || []), v]),
  };
}
