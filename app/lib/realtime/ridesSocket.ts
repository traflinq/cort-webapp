import { io, type Socket } from "socket.io-client";
import { apiClient } from "../services/api-client";

let shared: Socket | null = null;
let refs = 0;

/**
 * Socket.IO `auth` callback, evaluated on every (re)connect. Access tokens are
 * memory-only and rotate every 15 minutes, so a reconnect must fetch the
 * current one rather than reuse the token the socket was created with.
 * `shareToken` is for the public ride-share page, which has no session.
 */
export function socketAuth(shareToken?: string) {
  return (cb: (data: object) => void) => {
    if (shareToken) {
      cb({ token: shareToken });
      return;
    }
    apiClient.getFreshAccessToken().then(
      (token) => cb({ token }),
      () => cb({}),
    );
  };
}

/**
 * Ref-counted `/rides` socket shared by every admin consumer, so one tab keeps one websocket.
 * Callers attach their own listeners and must call `release` (and `socket.off` their handlers) on cleanup.
 */
export function acquireRidesSocket(): { socket: Socket; release: () => void } {
  if (!shared) {
    const apiUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8080";
    shared = io(`${apiUrl}/rides`, {
      auth: socketAuth(),
      transports: ["websocket"],
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 30_000,
      randomizationFactor: 0.5,
    });
  }
  refs += 1;
  const socket = shared;
  let released = false;
  return {
    socket,
    release: () => {
      if (released) return;
      released = true;
      refs -= 1;
      if (refs <= 0 && shared === socket) {
        socket.disconnect();
        shared = null;
        refs = 0;
      }
    },
  };
}
