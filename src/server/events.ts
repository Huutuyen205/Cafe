type Listener = (event: 'catalog.changed' | 'floor.changed' | 'shift.changed' | 'order.changed' | 'kds.changed') => void;
// Next can bundle the publishing and subscribing routes separately.
const scope = globalThis as typeof globalThis & { cafeListeners?: Set<Listener> };
const listeners = scope.cafeListeners ??= new Set<Listener>();

export function subscribe(listener: Listener) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

export function publish(event: Parameters<Listener>[0]) {
  for (const listener of listeners) {
    try { listener(event); }
    catch { listeners.delete(listener); } // A disconnected client cannot undo a committed write.
  }
}
