import { useEffect, useRef } from 'react';

interface BackHandlerEntry {
  id: number;
  priority: number;
  callback: () => void;
}

let nextHandlerId = 1;
const registry: BackHandlerEntry[] = [];

/**
 * Registers a LIFO back-navigation handler. Higher priority runs first;
 * among equal priorities, the most recently registered handler runs first.
 */
function registerBackHandler(priority: number, callback: () => void): () => void {
  const id = nextHandlerId++;
  registry.push({ id, priority, callback });

  return () => {
    const idx = registry.findIndex((item) => item.id === id);
    if (idx !== -1) {
      registry.splice(idx, 1);
    }
  };
}

/**
 * Executes the highest-priority active back handler (e.g., closes the topmost
 * open modal, drawer, or sub-view). Returns true if something handled Back.
 */
export function consumeTopBackHandler(): boolean {
  if (registry.length === 0) return false;

  let bestIdx = 0;
  for (let i = 1; i < registry.length; i++) {
    const curr = registry[i];
    const best = registry[bestIdx];
    if (curr.priority > best.priority || (curr.priority === best.priority && curr.id > best.id)) {
      bestIdx = i;
    }
  }

  const chosen = registry[bestIdx];
  if (!chosen) return false;
  chosen.callback();
  return true;
}

/**
 * React hook that intercepts Android hardware Back / gesture swipe-back
 * while `active` is true and runs `onBack` instead of exiting the app.
 */
export function useBackHandler(
  active: boolean,
  onBack: () => void,
  priority = 20
): void {
  const onBackRef = useRef(onBack);
  onBackRef.current = onBack;

  useEffect(() => {
    if (!active) return;
    return registerBackHandler(priority, () => onBackRef.current());
  }, [active, priority]);
}
