export function createEditorialHintCache<T>({
  ttlMs,
  maxEntries,
  now = Date.now,
}: {
  ttlMs: number;
  maxEntries: number;
  now?: () => number;
}) {
  const saved = new Map<string, { hint: T; expiresAt: number }>();
  const pending = new Map<string, Promise<T | null>>();

  function get(key: string) {
    const entry = saved.get(key);
    if (!entry) return null;
    if (entry.expiresAt > now()) return entry.hint;
    saved.delete(key);
    return null;
  }

  function load(key: string, generate: () => Promise<T | null>) {
    const existing = get(key);
    if (existing !== null) return Promise.resolve(existing);
    const running = pending.get(key);
    if (running) return running;

    const result = Promise.resolve()
      .then(generate)
      .then((hint) => {
        if (hint !== null) {
          saved.set(key, { hint, expiresAt: now() + ttlMs });
          if (saved.size > maxEntries) {
            const oldest = saved.keys().next().value;
            if (oldest !== undefined) saved.delete(oldest);
          }
        }
        return hint;
      })
      .finally(() => pending.delete(key));
    pending.set(key, result);
    return result;
  }

  return { get, load };
}
