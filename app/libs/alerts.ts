/** Price alerts, kept in this browser's storage and shared between its tabs. */

import type { Crude } from '@/app/hooks/useForecast';

export interface PriceAlert {
  id: string;
  crude: Crude;
  target: number;
  /** True: wait for the price to rise to the target. False: to fall to it. */
  rising: boolean;
  /** Set once the price got there. */
  reached?: { price: number; at: string };
}

export type Prices = Partial<Record<Crude, number>>;

/** Marks the alerts whose price has been reached. Returns `alerts` itself if there are none. */
export function checkAlerts(alerts: PriceAlert[], prices: Prices, now: Date): PriceAlert[] {
  let changed = false;
  const checked = alerts.map((alert) => {
    const price = prices[alert.crude];
    if (alert.reached || price === undefined) return alert;
    if (alert.rising ? price < alert.target : price > alert.target) return alert;
    changed = true;
    return { ...alert, reached: { price, at: now.toISOString() } };
  });
  return changed ? checked : alerts;
}

const KEY = 'price-alerts';
const NONE = '[]';
const listeners = new Set<() => void>();
let unsaved = NONE; // used where the browser doesn't allow storage

export function parseAlerts(stored: string): PriceAlert[] {
  try {
    const alerts = JSON.parse(stored);
    return Array.isArray(alerts) ? alerts : [];
  } catch {
    return [];
  }
}

/** For useSyncExternalStore: the alerts as text, so that equal alerts are equal. */
export const alertStore = {
  read(): string {
    try {
      return localStorage.getItem(KEY) ?? NONE;
    } catch {
      return unsaved;
    }
  },
  readOnServer: () => NONE,
  write(alerts: PriceAlert[]) {
    unsaved = JSON.stringify(alerts);
    try {
      localStorage.setItem(KEY, unsaved);
    } catch {
      // Kept until the page is closed.
    }
    listeners.forEach((listener) => listener());
  },
  subscribe(listener: () => void) {
    listeners.add(listener);
    window.addEventListener('storage', listener);
    return () => {
      listeners.delete(listener);
      window.removeEventListener('storage', listener);
    };
  },
};
