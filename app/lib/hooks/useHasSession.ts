import { useSyncExternalStore } from 'react';
import { apiClient } from '../services/api-client';

/**
 * True while this tab holds an access token. Re-renders on sign-in/sign-out
 * only — not on every 15-minute token rotation — so effects that open a
 * socket can depend on it without reconnecting each refresh.
 */
export function useHasSession(): boolean {
    return useSyncExternalStore(
        apiClient.subscribeToken,
        () => apiClient.isAuthenticated(),
        () => false,
    );
}
