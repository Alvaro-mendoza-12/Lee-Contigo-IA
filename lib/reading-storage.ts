/** Each mounted private reading page carries an opaque identifier. Historical
 * device-wide data has no verified owner and stays outside these namespaces. */
export function readingStorageScope() {
  if (typeof document === "undefined") return "";
  const scope = document.querySelector<HTMLElement>("[data-reading-workspace]")
    ?.dataset.readingWorkspace;
  return scope && /^[a-f0-9]{64}$/.test(scope) ? scope : "sin-identidad";
}
export function readingStorageKey(base: string, scope = readingStorageScope()) {
  return scope ? base + ":" + scope : base;
}
