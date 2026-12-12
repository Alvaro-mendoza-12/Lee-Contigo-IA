// One local namespace per browser, shared by all offline activities.
export const localScope = "0".repeat(64);
export function readingStorageScope() { return localScope; }
export function readingStorageKey(base: string, scope = readingStorageScope()) {
  return scope && scope !== localScope ? base + ":" + scope : base;
}
