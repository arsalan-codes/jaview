"use client";

import * as React from "react";
import { createContext, useCallback, useContext } from "react";

/**
 * Tiny session context — lets client components refresh
 * the server-rendered session after profile changes.
 */

type SessionContextValue = {
  refresh: () => Promise<void>;
};

const SessionContext = createContext<SessionContextValue>({
  refresh: async () => {},
});

export function SessionProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const refresh = useCallback(async () => {
    await fetch("/api/auth/me", { cache: "no-store" }).catch(() => null);
  }, []);

  return (
    <SessionContext.Provider value={{ refresh }}>
      {children}
    </SessionContext.Provider>
  );
}

export function useSession() {
  return useContext(SessionContext);
}
