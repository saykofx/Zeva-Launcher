import type React from "react";
import { useEffect, useRef, useState, useMemo } from "react";
import { open } from "@tauri-apps/plugin-shell";
import { useUserStore } from "../../../store/user";
import api from "../../../lib/axios";
import { useSafeSetState } from "../../utils/reactUtils";
import "./auth-page.css";

type AuthStatus = "idle" | "waiting" | "success" | "failed" | "banned";

const LoadingDots = () => (
  <span className="auth-dots" aria-hidden>
    <span className="auth-dot" />
    <span className="auth-dot" />
    <span className="auth-dot" />
  </span>
);

const AuthPage: React.FC = () => {
  const [status, setStatus] = useState<AuthStatus>("idle");
  const accessToken = useUserStore((s) => s.accessToken);
  const safeSetState = useSafeSetState();

  const isMountedRef = useRef(true);
  const loginInProgressRef = useRef(false);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    if (accessToken && (status === "waiting" || loginInProgressRef.current)) {
      loginInProgressRef.current = false;
      safeSetState(setStatus, "success", isMountedRef);
    }
  }, [accessToken, safeSetState, status]);

  const handleAuthentication = async () => {
    if (status !== "idle" && status !== "failed") return;
    if (loginInProgressRef.current) return;

    loginInProgressRef.current = true;
    safeSetState(setStatus, "waiting", isMountedRef);

    try {
      const result = await api.discord.getCallback();
      const authUrl =
        typeof result?.data === "string"
          ? result.data.trim()
          : typeof (result?.data as { url?: string } | undefined)?.url === "string"
            ? (result.data as { url: string }).url.trim()
            : "";

      if (!result?.ok || !authUrl) {
        throw new Error(result?.error || "Invalid callback response");
      }
      await open(authUrl);
    } catch (error) {
      console.error("[Auth] Login initiation failed:", error);
      loginInProgressRef.current = false;
      safeSetState(setStatus, "failed", isMountedRef);
    }
  };

  const buttonLabel = useMemo(() => {
    switch (status) {
      case "waiting":
        return "Waiting...";
      case "success":
        return "Success";
      case "failed":
        return "Failed";
      case "banned":
        return "Banned";
      default:
        return "Authenticate with Discord";
    }
  }, [status]);

  const isWaiting = status === "waiting";

  return (
    <div className="auth-page">
      <section className="auth-card" aria-label="Authenticate">
        <div className="auth-card-glow" />

        <div className="auth-card-body">
          <div className="auth-copy">
            <h1 className="auth-title">Welcome to Zeva</h1>
            <p className="auth-subtitle">
              Sign in with Discord to sync your account.
            </p>
          </div>

          <button
            type="button"
            className="auth-button"
            onClick={handleAuthentication}
            disabled={isWaiting || status === "success"}
          >
            {isWaiting ? (
              <>
                <LoadingDots />
                <span className="auth-button-text">{buttonLabel}</span>
              </>
            ) : (
              <span
                className={`auth-button-text ${
                  status === "idle" ? "auth-button-text-strong" : ""
                }`}
              >
                {buttonLabel}
              </span>
            )}
          </button>

          <footer className="auth-footer">
            <p className="auth-footnote">
              If your browser asks, choose{" "}
              <span className="auth-footnote-strong">Open Zeva</span>.
            </p>
          </footer>
        </div>
      </section>
    </div>
  );
};

export default AuthPage;
