"use client";

import { useState, type ReactNode } from "react";
import { Provider } from "react-redux";
import type { Store } from "@reduxjs/toolkit";
import { useAuth } from "../contexts/auth-context";

interface Props {
    makeStore: () => Store;
    children: ReactNode;
}

/**
 * Redux provider whose store belongs to the signed-in user. Logging out and
 * back in as someone else is a client-side navigation, so a module-level store
 * would keep the previous user's cached data. Keying on the user id gives each
 * user a fresh store and remounts the portal's component state with it.
 */
export function UserScopedStoreProvider({ makeStore, children }: Props) {
    const { user } = useAuth();
    return (
        <StoreInstance key={user?.id ?? "anonymous"} makeStore={makeStore}>
            {children}
        </StoreInstance>
    );
}

function StoreInstance({ makeStore, children }: Props) {
    const [store] = useState(makeStore);
    return <Provider store={store}>{children}</Provider>;
}
