import React, { useEffect, useRef, useCallback } from "react";
import { useUserStore } from "../../../store/user";
import { getWebSocketURL } from "../../../lib/axios/client/config";
import { cleanWsUrl } from "../../utils";
import { ConnectionState, useWebSocket } from "../../../lib/socket";
import { useConnectionStatus } from "./ConnectionStatus";
import type { User } from "../../types/user";

const RuntimeInitializer: React.FC = () => {
  const websocket = useWebSocket();
  const user = useUserStore();
  const { updateStatus } = useConnectionStatus();

  const mountedRef = useRef(true);
  const handlersSetup = useRef(false);
  const userRequestSent = useRef(false);
  const currentTokenRef = useRef<string | null>(null);
  const cleanupFunctions = useRef<(() => void)[]>([]);
  const websocketRef = useRef(websocket);
  const userRef = useRef(user);
  const updateStatusRef = useRef(updateStatus);

  websocketRef.current = websocket;
  userRef.current = user;
  updateStatusRef.current = updateStatus;

  const cleanup = useCallback(() => {
    cleanupFunctions.current.forEach((fn) => fn());
    cleanupFunctions.current = [];
    handlersSetup.current = false;
    userRequestSent.current = false;

    updateStatusRef.current({
      handlersSetup: false,
      userRequestSent: false,
    });
  }, []);

  const setupMessageHandlers = useCallback(() => {
    if (handlersSetup.current) return;

    cleanup();

    const unsubUser = websocketRef.current.onMessage("user", (event) => {
      const payload = event.payload as any;
      const userData = payload.token as User | undefined;
      if (userData) {
        userRef.current.setUser(userData);
        console.log("[Runtime] User authenticated:", userData.id);
      } else {
        console.warn("[Runtime] Invalid user data received");
      }
    });

    const unsubError = websocketRef.current.onMessage("error", (event) => {
      const payload = event.payload as any;
      const eventAny = event as any;
      const payloadMsg =
        payload && typeof payload === "object" && typeof payload.message === "string"
          ? payload.message
          : null;
      const errorCode = String(
        eventAny.error || payload?.error || ""
      ).toLowerCase();
      const reasonRaw =
        (typeof eventAny.reason === "string" && eventAny.reason) ||
        (typeof payload?.reason === "string" && payload.reason) ||
        "";
      const errorMsg =
        payloadMsg ||
        event.message ||
        eventAny.error ||
        "Unknown error";
      const normalized = String(errorMsg).toLowerCase();
      const isBanned =
        errorCode === "account_banned" ||
        errorCode.includes("banned") ||
        normalized.includes("you have been banned") ||
        normalized.includes("account_banned") ||
        normalized.includes("banned for");

      if (isBanned) {
        const banMessage =
          typeof errorMsg === "string" && errorMsg.toLowerCase().includes("banned")
            ? errorMsg
            : `You have been banned for ${(reasonRaw || "account ban").replace(/_/g, " ")}.`;
        console.warn("[Runtime] Account banned — keeping session:", banMessage);
        userRef.current.setBanReason(banMessage);
        userRequestSent.current = false;
        updateStatusRef.current({
          handlersSetup: handlersSetup.current,
          userRequestSent: false,
        });
        return;
      }

      const isNonBlockingStorefrontError = normalized.includes(
        "storefront request failed"
      );
      if (isNonBlockingStorefrontError) {
        console.warn("[Runtime] WebSocket warning:", errorMsg);
      } else if (
        normalized.includes("websocket") ||
        normalized.includes("socket") ||
        normalized.includes("user not found")
      ) {
        // User not found alone must not force logout (banned used to look like this).
        console.warn("[Runtime] WebSocket warning:", errorMsg);
      } else {
        console.warn("[Runtime] WebSocket error:", errorMsg);
      }

      // Only sign out on a truly dead session — never on ban / missing profile.
      if (errorMsg.includes("Invalid token") || errorCode === "invalid token") {
        console.warn("[Runtime] Invalid token — signing out");
        userRef.current.signOut();
      }

      userRequestSent.current = false;
      updateStatusRef.current({
        handlersSetup: handlersSetup.current,
        userRequestSent: false,
      });
    });

    cleanupFunctions.current = [unsubUser, unsubError];
    handlersSetup.current = true;

    updateStatusRef.current({
      handlersSetup: true,
      userRequestSent: userRequestSent.current,
    });
  }, [cleanup]);

  const requestUserData = useCallback(async () => {
    if (
      userRequestSent.current ||
      !handlersSetup.current ||
      !websocketRef.current.isConnected() ||
      !mountedRef.current
    ) {
      return;
    }

    try {
      userRequestSent.current = true;
      updateStatusRef.current({
        handlersSetup: handlersSetup.current,
        userRequestSent: true,
      });

      await websocketRef.current.send({ type: "request_user" });
      console.log("[Runtime] User data requested");
    } catch (error) {
      console.error("[Runtime] Failed to request user data:", error);
      userRequestSent.current = false;
      updateStatusRef.current({
        handlersSetup: handlersSetup.current,
        userRequestSent: false,
      });
    }
  }, []);

  const connectWebSocket = useCallback(async () => {
    const accessToken = userRef.current.accessToken;
    if (!accessToken || !mountedRef.current) return;

    const tokenChanged = currentTokenRef.current !== accessToken;
    const isConnected = websocketRef.current.isConnected();

    if (!tokenChanged && isConnected) {
      return;
    }

    if (isConnected && tokenChanged) {
      websocketRef.current.disconnect();
      await new Promise((resolve) => setTimeout(resolve, 100));
    }

    try {
      currentTokenRef.current = accessToken;
      const wsUrl = cleanWsUrl(
        `${getWebSocketURL()}?token=${encodeURIComponent(accessToken)}`
      );

      await websocketRef.current.connect({
        url: wsUrl,
        heartbeat: {
          enabled: true,
          interval: 30000,
          timeout: 10000,
        },
        reconnect: {
          enabled: true,
          maxAttempts: 5,
          delay: 1000,
          backoffMultiplier: 1.5,
        },
      });

      console.log("[Runtime] WebSocket connected");
    } catch (error) {
      console.warn("[Runtime] WebSocket connection failed:", error);
      currentTokenRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      mountedRef.current = false;
      cleanup();
    };
  }, [cleanup]);

  useEffect(() => {
    setupMessageHandlers();
  }, [setupMessageHandlers]);

  useEffect(() => {
    if (!mountedRef.current) return;

    const unsubscribe = useWebSocket.subscribe(
      (state) => state.state,
      (state) => {
        if (!mountedRef.current) return;

        switch (state) {
          case ConnectionState.CONNECTED:
            userRequestSent.current = false;
            if (handlersSetup.current && mountedRef.current) {
              requestUserData();
            }
            break;

          case ConnectionState.DISCONNECTED:
          case ConnectionState.ERROR:
            userRequestSent.current = false;
            updateStatus({
              handlersSetup: handlersSetup.current,
              userRequestSent: false,
            });
            if (userRef.current.accessToken) {
              console.warn("[Runtime] WebSocket unavailable — sign out to refresh session");
            }
            break;

          case ConnectionState.RECONNECTING:
            userRequestSent.current = false;
            updateStatus({
              handlersSetup: handlersSetup.current,
              userRequestSent: false,
            });
            break;
        }
      }
    );

    const currentState = websocketRef.current.getState();
    if (
      currentState === ConnectionState.CONNECTED &&
      !userRequestSent.current &&
      handlersSetup.current
    ) {
      requestUserData();
    }

    return unsubscribe;
  }, []);

  useEffect(() => {
    if (!mountedRef.current) return;

    if (user.accessToken) {
      if (!handlersSetup.current) {
        setupMessageHandlers();
      }
      const tokenChanged = currentTokenRef.current !== user.accessToken;
      if (tokenChanged || !websocketRef.current.isConnected()) {
        connectWebSocket();
      }
    } else {
      if (websocketRef.current.isConnected()) {
        websocketRef.current.disconnect();
      }
      currentTokenRef.current = null;
      userRequestSent.current = false;
      updateStatusRef.current({
        handlersSetup: handlersSetup.current,
        userRequestSent: false,
      });
    }
  }, [user.accessToken]);

  useEffect(() => {
    const onFocus = () => {
      if (!mountedRef.current || !userRef.current.accessToken) return;
      if (!websocketRef.current.isConnected()) {
        void connectWebSocket();
      }
    };

    window.addEventListener("focus", onFocus);
    return () => window.removeEventListener("focus", onFocus);
  }, [connectWebSocket]);

  return null;
};

export default React.memo(RuntimeInitializer);
