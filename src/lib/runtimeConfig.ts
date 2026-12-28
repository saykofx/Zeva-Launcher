import { invoke } from "@tauri-apps/api/core";

export type RuntimeConfig = {
  api_base_url: string;
  ws_url: string;
  download_base_url: string;
  game_version?: string;
  caldera_port?: number | null;
  issued_at_unix_ms: number;
  expires_at_unix_ms: number;
};

const STORAGE_KEY = "runtime_config_v1";
const LEGACY_PUBLIC_IP = "26.22.30.65";

function purgeLegacyRuntimeConfig(): void {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return;
    if (raw.includes(LEGACY_PUBLIC_IP)) {
      localStorage.removeItem(STORAGE_KEY);
    }
  } catch {
    localStorage.removeItem(STORAGE_KEY);
  }
}

export async function applyRuntimeConfig(config: RuntimeConfig): Promise<void> {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(config));
  const { default: apiClient } = await import("./axios");
  apiClient.updateConfig({ baseURL: config.api_base_url });
}

export const initRuntimeConfig = async (): Promise<RuntimeConfig | null> => {
  purgeLegacyRuntimeConfig();

  try {
    const config = await invoke<RuntimeConfig>("get_runtime_config");
    await applyRuntimeConfig(config);
    return config;
  } catch {
    return null;
  }
};

export const getRuntimeConfig = (): RuntimeConfig | null => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as RuntimeConfig;
    if (parsed.api_base_url?.includes(LEGACY_PUBLIC_IP)) {
      localStorage.removeItem(STORAGE_KEY);
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
};
