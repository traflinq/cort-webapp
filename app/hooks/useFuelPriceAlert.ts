import { useCallback, useEffect, useState } from 'react';
import { apiClient } from '@/app/lib/services/api-client';
import type { FuelPriceReminder } from '@/app/lib/services/types';

const HOUR_MS = 3_600_000;
const FUEL_LABEL: Record<'PETROL' | 'DIESEL', string> = { PETROL: 'petrol', DIESEL: 'diesel' };

const dismissedKey = () => `fuelPriceAlert_${new Date().toDateString()}`;

/**
 * Fuel prices are revised on the 1st and the 16th. The reminder shows from then
 * until both the petrol and diesel prices have been saved for that period
 * (saving the same price counts). Dismissing hides it for the rest of the day.
 */
export const useFuelPriceAlert = () => {
  const [reminder, setReminder] = useState<FuelPriceReminder | null>(null);
  const [isDismissed, setIsDismissed] = useState(false);

  const check = useCallback(async () => {
    let next: FuelPriceReminder | null = null;
    try {
      next = await apiClient.getFuelPriceReminder();
    } catch {
      // No pricing access or a network error: show nothing rather than a stale nag.
    }
    setIsDismissed(localStorage.getItem(dismissedKey()) === 'true');
    setReminder(next);
  }, []);

  useEffect(() => {
    // check only sets state after its await; the compiler can't see the async boundary.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void check();
    // Pick up a price saved in another tab, and a new period starting.
    const onFocus = () => void check();
    window.addEventListener('focus', onFocus);
    const interval = setInterval(check, HOUR_MS);
    return () => {
      window.removeEventListener('focus', onFocus);
      clearInterval(interval);
    };
  }, [check]);

  const handleDismiss = () => {
    localStorage.setItem(dismissedKey(), 'true');
    setIsDismissed(true);
  };

  const pending = reminder?.pending ?? [];
  const alertMessage = reminder
    ? `⚠️ Reminder: Please update the ${pending.map((f) => FUEL_LABEL[f]).join(' and ')} ${
        pending.length > 1 ? 'prices' : 'price'
      } for the ${reminder.period_day === 1 ? 'beginning' : 'middle'} of the month.`
    : '';

  return { showAlert: Boolean(reminder?.due) && !isDismissed, alertMessage, handleDismiss };
};
