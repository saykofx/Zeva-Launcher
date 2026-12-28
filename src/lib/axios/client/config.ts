import { ApiConfig } from "../../../app/types/client";
import { getRuntimeConfig } from "../../runtimeConfig";

export const getBaseURL = (): string => {
  return (
    getRuntimeConfig()?.api_base_url ||
    import.meta.env.VITE_API_BASE_URL ||
    "http://127.0.0.1:3551/h/d/v1"
  );
};

export const DEFAULT_CONFIG: Required<ApiConfig> = {
  baseURL: getBaseURL(),
  apiKey:
    import.meta.env.VITE_ZEVA_API_KEY ||
    "a9f3e5c2-38b4-4d0f-9a7e-84ec4bdb9b35",
  timeout: 5000,
  retries: 3,
  retryDelay: 1000,
};

export const API_ENDPOINTS = {
  DISCORD_CALLBACK: "/discord/callback",
  AUTH_EXCHANGE_CREATE: "/auth/exchange/create",
} as const;

export const getWebSocketURL = (): string => {
  const apiBase = getBaseURL();
  const isLocalBackend =
    apiBase.includes("127.0.0.1") || apiBase.includes("localhost");

  if (isLocalBackend) {
    return "ws://127.0.0.1:9999";
  }

  return (
    getRuntimeConfig()?.ws_url ||
    import.meta.env.VITE_WS_URL ||
    "ws://127.0.0.1:9999"
  );
};

export const getDownloadBaseURL = (): string => {
  return (
    getRuntimeConfig()?.download_base_url ||
    import.meta.env.VITE_DOWNLOAD_BASE_URL ||
    "http://127.0.0.1:3551"
  );
};
