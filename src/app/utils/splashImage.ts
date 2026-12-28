import type { SyntheticEvent } from "react";
import { convertFileSrc } from "@tauri-apps/api/core";

export const SPLASH_FALLBACK = "/launchmodal.png";

const BROKEN_IMAGE_PLACEHOLDER =
  "data:image/svg+xml," +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="400" height="240" viewBox="0 0 400 240"><rect fill="#292524" width="400" height="240"/></svg>'
  );

export function splashImageSrc(splashFile: string | undefined): string {
  if (splashFile) return convertFileSrc(splashFile);
  return SPLASH_FALLBACK;
}

export function handleSplashError(e: SyntheticEvent<HTMLImageElement>) {
  const img = e.currentTarget;
  if (img.src.includes("momykura.png")) {
    img.onerror = null;
    img.src = BROKEN_IMAGE_PLACEHOLDER;
    return;
  }
  img.src = SPLASH_FALLBACK;
}
