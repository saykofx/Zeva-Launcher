"use client";

import { useState, useMemo } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Settings, Trash2, ArrowLeft } from "lucide-react";
import { LaunchModal } from "./build-detail/modals/LaunchModal";
import { DeleteModal } from "./build-detail/modals/DeleteModal";
import { SettingsModal } from "./build-detail/modals/SettingsModal";
import { DownloadModal } from "./build-detail/modals/DownloadModal";
import type { BuildConfig, LaunchStatus } from "./build-detail/types";
import { useSettingsStore } from "../../../../store/settings";
import { useBuildStore } from "../../../../store/build";
import { useUserStore } from "../../../../store/user";
import { useAuth } from "../../../hooks/useAuth";
import { invoke } from "@tauri-apps/api/core";
import api from "../../../../lib/axios";
import { FileManager } from "../../../components/managers/FileManager";
import { TintedButton } from "../../../components/ui/tinted-button";
import { getRuntimeConfig } from "../../../../lib/runtimeConfig";
import {
  resolveCalderaGameVersion,
  normalizeGameVersion,
  TARGET_GAME_VERSION,
  isGameVersionSupported,
  SUPPORTED_VERSIONS_LABEL,
} from "../../../utils/versions";
import { handleSplashError } from "../../../utils/splashImage";
import { SPLASH_BMP_SIZE, SPLASH_BMP_URL } from "../../../utils/buildUtils";

interface BuildDetailProps {
  buildId: string;
  onBack: () => void;
}

function decodeJwtPayload(token: string): Record<string, unknown> | null {
  try {
    const raw = token.startsWith("eg1~") ? token.slice(4) : token;
    const parts = raw.split(".");
    if (parts.length < 2) return null;
    const b64 = parts[1].replace(/-/g, "+").replace(/_/g, "/");
    return JSON.parse(atob(b64)) as Record<string, unknown>;
  } catch {
    return null;
  }
}

const BUILD_PRESETS: Record<string, BuildConfig> = {
  "16.50": {
    title: "Chapter 2 Season 6",
    subtitle: "Primal",
    version: "16.50",
    status: "Unknown",
    size: "0.00",
    releaseDate: "May 2021",
    image:
      "https://cdn2.unrealengine.com/Fortnite%2Ffortnite-game%2Fplaylistinformation%2Fv19-00-1920x1080-1920x1080-4b4c5e5e5e5e.jpg",
    description:
      "Fortnite Chapter 2 Season 6 — Primal season with crafting and wildlife.",
    highlights: [],
    stats: [],
    gradientColors: "",
    hoverGradientColors: "",
    theme: {
      primary: "sky",
      secondary: "cyan",
    },
  },
  "18.40": {
    title: "Chapter 2 Season 8",
    subtitle: "Cubed",
    version: "18.40",
    status: "Unknown",
    size: "0.00",
    releaseDate: "Nov 2021",
    image:
      "https://cdn2.unrealengine.com/Fortnite%2Ffortnite-game%2Fplaylistinformation%2Fv19-00-1920x1080-1920x1080-4b4c5e5e5e5e.jpg",
    description:
      "Fortnite Chapter 2 Season 8 — Cubed season with the Cube Queen and sideways reality.",
    highlights: [],
    stats: [],
    gradientColors: "",
    hoverGradientColors: "",
    theme: {
      primary: "violet",
      secondary: "fuchsia",
    },
  },
};

function isBanLaunchMessage(message: string): boolean {
  const lower = message.toLowerCase();
  return (
    lower.includes("you have been banned") ||
    lower.includes("account is banned") ||
    lower.includes("hwid_banned") ||
    lower.includes("ip_banned") ||
    lower.includes("account_banned")
  );
}

export default function BuildDetail({ buildId, onBack }: BuildDetailProps) {
  const [launchStatus, setLaunchStatus] = useState<LaunchStatus>("idle");
  const [launchErrorMessage, setLaunchErrorMessage] = useState("");
  const [gameRunning, setGameRunning] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const banReason = useUserStore((s) => s.banReason);

  const [showDownloadModal, setShowDownloadModal] = useState(false);
  const [showDeletionModal, setShowDeletionModal] = useState(false);
  const [filesToDownload, setFilesToDownload] = useState<
    Array<{ name: string; url: string; size: number; destPath?: string }>
  >([]);
  const [currentBuildPath, setCurrentBuildPath] = useState<string>("");
  const [deletionProgress, setDeletionProgress] = useState({
    current: 0,
    total: 0,
    currentFile: "",
  });

  const user = useAuth();
  const isLoading =
    user !== null && typeof user === "object" && "loading" in user;
  const isAuthenticated = user !== null && !isLoading;
  const userData = isAuthenticated ? user : null;

  const {
    bubbleWrapBuilds,
    resetOnRelease,
    toggleBubbleWrapBuilds,
    toggleResetOnRelease,
  } = useSettingsStore();

  const installed = useBuildStore((s) => s.builds.find((b) => b.id === buildId));
  const config = useMemo((): BuildConfig | undefined => {
    const preset = BUILD_PRESETS[buildId];
    if (preset) {
      return {
        ...preset,
        status: installed?.status ?? preset.status,
        size: installed?.size ?? preset.size,
      };
    }
    // No hardcoded preset: build the config from the imported build itself.
    if (installed) {
      return {
        title: installed.title || `Build ${installed.version}`,
        subtitle: installed.subtitle || `Version ${installed.version}`,
        version: installed.version,
        status: installed.status ?? "Imported",
        size: installed.size ?? "0.00",
        releaseDate: installed.releaseDate ?? "",
        image: installed.splash ?? "",
        description:
          installed.description ?? `Imported ${installed.title} build.`,
        highlights: [],
        stats: [],
        gradientColors: "",
        hoverGradientColors: "",
        theme: { primary: "gray", secondary: "indigo" },
      };
    }
    return undefined;
  }, [buildId, installed]);
  const buildData = {
    id: buildId,
    title: config?.title || "Unknown Build",
    subtitle: config?.subtitle || "",
    version: config?.version || buildId,
    status: config?.status || "Unknown",
    size: config?.size || "0 GB",
    splash: installed?.splash,
  };

  const heroImageSrc = "/banner.jpg";

  if (!config) {
    return (
      <div className="min-h-screen bg-transparent text-white flex items-center justify-center p-6">
        <div className="text-center max-w-md">
          <h2 className="text-2xl font-bold mb-4 text-gray-200">
            Build Not Found
          </h2>
          <p className="text-gray-400 mb-6">
            The requested build configuration could not be found.
          </p>
          <button
            onClick={onBack}
            className="cursor-pointer flex items-center gap-2 px-6 py-3 bg-black/40 backdrop-blur-md hover:bg-black/60 rounded-xl transition-colors duration-200 border border-white/10"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to Library
          </button>
        </div>
      </div>
    );
  }

  const proceedWithLaunch = async (build: any) => {
    const failLaunch = (message: string, options?: { signOut?: boolean }) => {
      setLaunchErrorMessage(message);
      setLaunchStatus("error");
      const banned = isBanLaunchMessage(message);
      if (banned) {
        useUserStore.getState().setBanReason(message);
      }
      // Never sign out on ban — stay on library with Launch disabled.
      if (options?.signOut && !banned) {
        useUserStore.getState().signOut();
      }
      // Keep ban sticky; clear other errors after a few seconds.
      if (!banned) {
        setTimeout(() => {
          setLaunchStatus("idle");
          setLaunchErrorMessage("");
        }, 4000);
      }
    };

    try {
      const { shipping } = build;
      const filePath = shipping.replace("/", "\\");
      const fileExists = await invoke<boolean>("file_exists", { filePath });

      if (!fileExists) {
        failLaunch(
          `Build file does not exist at path: "${filePath}". The build may be invalid, missing, or corrupted.`
        );
        return;
      }

      const accessToken = useUserStore.getState().accessToken || "";
      if (!accessToken) {
        failLaunch("Session expired — please log in again", { signOut: true });
        return;
      }

      const tokenPayload = decodeJwtPayload(accessToken);
      const rawToken = accessToken.startsWith("eg1~")
        ? accessToken.slice(4)
        : accessToken;

      const launchSecret =
        ((userData as any)?.hellowelcometocrystalfortnite as string) ||
        ((userData as any)?.hellowelcometoZevafortnite as string) ||
        ((tokenPayload?.secret as string) ?? "") ||
        rawToken ||
        "";

      const exchangeCode = await api.auth.createExchangeCode(
        launchSecret,
        accessToken
      );

      if (!exchangeCode.ok) {
        const errorMessage = exchangeCode.error || "Failed to create exchange code";
        const banned = isBanLaunchMessage(errorMessage);
        const sessionExpired =
          !banned &&
          (exchangeCode.status === 401 ||
            errorMessage.toLowerCase().includes("session expired") ||
            errorMessage.toLowerCase().includes("log in again"));

        failLaunch(errorMessage, { signOut: sessionExpired });
        return;
      }

      const data = exchangeCode?.data;
      if (!data || typeof data !== "object") {
        failLaunch("Invalid exchange code: server response was missing or malformed.");
        return;
      }

      if (!("code" in data)) {
        failLaunch("Invalid exchange code: 'code' field is missing.");
        return;
      }

      if (typeof data.code !== "string") {
        failLaunch("Invalid exchange code: 'code' must be a string.");
        return;
      }

      if (data.code.trim() === "") {
        failLaunch("Invalid exchange code: 'code' cannot be empty.");
        return;
      }

      setLaunchErrorMessage("");
      setLaunchStatus("loading");

      const backendGameVersion =
        getRuntimeConfig()?.game_version || TARGET_GAME_VERSION;
      const launchVersion = resolveCalderaGameVersion(
        normalizeGameVersion(build.version),
        backendGameVersion
      );

      const accountId =
        userData?.id ||
        (typeof tokenPayload?.sub === "string" ? tokenPayload.sub : "") ||
        "";

      const isLaunched = await invoke("launch_game", {
        filePath,
        exchangeCode: data?.code,
        version: launchVersion,
        isLocal: process.env.NODE_ENV === "development" ? true : false,
        token: rawToken,
        accountId,
      });

      if (!isLaunched) {
        failLaunch("Failed to launch game.");
        return;
      }

      setLaunchErrorMessage("");
      setLaunchStatus("success");
      setTimeout(() => {
        setLaunchStatus("idle");
        setGameRunning(true);
      }, 2000);
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Failed to launch build.";
      failLaunch(message);
    }
  };

  const handleLaunch = async () => {
    const existingBan = useUserStore.getState().banReason;
    if (existingBan) {
      setLaunchErrorMessage(existingBan);
      setLaunchStatus("error");
      return;
    }

    setLaunchErrorMessage("");
    setLaunchStatus("starting");
    try {
      const buildStore = useBuildStore.getState();
      const build = buildStore.builds.find((b) => b.id === buildId);
      if (!build) {
        setLaunchStatus("idle");
        return;
      }

      const settingsStore = useSettingsStore.getState();

      if (!user) {
        setLaunchStatus("idle");
        return;
      }

      if (!build.path) {
        setLaunchStatus("idle");
        return;
      }

      if (!isGameVersionSupported(build.version)) {
        setLaunchErrorMessage(
          `Only Fortnite ${SUPPORTED_VERSIONS_LABEL} are supported on this server.`
        );
        setLaunchStatus("idle");
        return;
      }

      if (settingsStore.bubbleWrapBuilds) {
        const bubbleWrapFiles = await FileManager.getBubbleWrapFiles();
        const filesStatus = await FileManager.getBubbleWrapFileStatus(
          build.path
        );

        if (filesStatus.existing.length > 0) {
          setShowDeletionModal(true);
          setDeletionProgress({
            current: 0,
            total: filesStatus.existing.length,
            currentFile: "",
          });

          for (let i = 0; i < bubbleWrapFiles.length; i++) {
            const file = bubbleWrapFiles[i];
            const filePath = `${build.path}\\Content\\Paks\\${file.name}`;

            setDeletionProgress({
              current: i + 1,
              total: bubbleWrapFiles.length,
              currentFile: file.name,
            });

            try {
              const fileExists = await FileManager.fileExists(filePath);
              if (fileExists) {
                await invoke("delete_file", { filePath });
                console.log(`Deleted existing file: ${file.name}`);
              }

              await new Promise((resolve) => setTimeout(resolve, 200));
            } catch (error) {
              console.warn(`Failed to delete ${file.name}:`, error);
            }
          }

          setShowDeletionModal(false);
        }
      }

      const files = await FileManager.getRequiredFiles(
        settingsStore,
        build.path
      );

      // Always (re)download the Zeva Splash.bmp on launch: delete the old one
      // and fetch the latest, into FortniteGame\Content\Splash\Splash.bmp.
      const splashFile = {
        name: "Splash.bmp",
        url: SPLASH_BMP_URL,
        size: SPLASH_BMP_SIZE,
        destPath: `${build.path.replace(/[\\/]+$/, "")}\\Content\\Splash\\Splash.bmp`,
      };

      const allFiles = [splashFile, ...files];

      setFilesToDownload(allFiles);
      setCurrentBuildPath(build.path);
      setShowDownloadModal(true);
      return;
    } catch {
      setLaunchStatus("idle");
    }
  };

  const handleDownloadComplete = async () => {
    setShowDownloadModal(false);
    setFilesToDownload([]);
    setCurrentBuildPath("");

    const buildStore = useBuildStore.getState();
    const build = buildStore.builds.find((b) => b.id === buildId);
    if (build) {
      await proceedWithLaunch(build);
    } else {
      setLaunchStatus("idle");
    }
  };

  const handleDownloadCancel = () => {
    setShowDownloadModal(false);
    setFilesToDownload([]);
    setCurrentBuildPath("");
    setLaunchStatus("idle");
  };

  const handleClose = async () => {
    try {
      const buildStore = useBuildStore.getState();
      const build = buildStore.builds.find((b) => b.id === buildId);
      if (!build) {
        return;
      }

      await invoke("close_game");
      setGameRunning(false);
    } catch {
      // ignore close failures
    }
  };

  const isLaunching = launchStatus === "starting" || launchStatus === "loading";
  const isBanned = Boolean(banReason);
  const isDisabled = isLaunching || isBanned;

  const handleDelete = async () => {
    setIsDeleting(true);
    const buildStore = useBuildStore.getState();
    const build = buildStore.builds.find((b) => b.id === buildId);

    if (!build) {
      return;
    }

    buildStore.removeBuild(build.id);
    setShowDeleteConfirm(false);
    setIsDeleting(false);

    setTimeout(() => {
      onBack();
    }, 300);
  };

  const parseTitle = (title: string) => {
    if (title.startsWith("Welcome to ")) {
      return {
        welcome: "Welcome to",
        mainTitle: title.replace("Welcome to ", ""),
      };
    }
    return {
      welcome: "Welcome to",
      mainTitle: title,
    };
  };

  const { mainTitle } = parseTitle(config.title);

  return (
    <div
      className="min-h-screen bg-transparent text-white font-sans"
    >
      <motion.div
        className="p-3"
        initial={{ opacity: 0, y: 18 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, delay: 0.06, ease: [0.17, 0.9, 0.2, 1] }}
      >
        <div className="relative h-[68vh] sm:h-[78vh] rounded-xl sm:rounded-2xl overflow-hidden bg-stone-900/40 border border-stone-800/30 group">
          <motion.div
            className="absolute left-3 top-3 z-20 flex w-[calc(100%-1.5rem)] items-start justify-between gap-2 sm:left-4 sm:top-4 sm:w-[calc(100%-2rem)]"
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
          >
            <button
              type="button"
              onClick={onBack}
              className="cursor-pointer flex items-center gap-2 sm:gap-3 text-gray-300 hover:text-white transition-colors duration-200 bg-black/35 backdrop-blur-md hover:bg-black/50 px-3 sm:px-4 py-2 rounded-lg border border-white/10 text-sm sm:text-base"
            >
              <ArrowLeft className="w-4 h-4 sm:w-5 sm:h-5" />
              <span className="hidden sm:inline">Back to Library</span>
              <span className="sm:hidden">Back</span>
            </button>

            <div className="flex items-center gap-2 sm:gap-3">
              <button
                type="button"
                onClick={() => setShowSettings(true)}
                className="cursor-pointer p-2 sm:p-3 bg-black/35 backdrop-blur-md hover:bg-black/50 text-gray-300 hover:text-white rounded-lg transition-colors duration-200 border border-white/10"
              >
                <Settings className="w-4 h-4 sm:w-5 sm:h-5" />
              </button>

              <button
                type="button"
                onClick={() => setShowDeleteConfirm(true)}
                className="cursor-pointer p-2 sm:p-3 bg-black/35 backdrop-blur-md hover:bg-Zeva-error/25 text-gray-300 hover:text-Zeva-error rounded-lg transition-colors duration-200 border border-white/10 hover:border-Zeva-error/50"
              >
                <Trash2 className="w-4 h-4 sm:w-5 sm:h-5" />
              </button>
            </div>
          </motion.div>

          <img
            src={heroImageSrc}
            alt={buildData.title}
            className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
            onError={handleSplashError}
          />
          <div className="absolute inset-0 bg-gradient-to-r from-black/80 via-black/40 to-transparent" />
          <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent" />

          <div className="absolute inset-0 flex flex-col justify-center px-12 z-10">
            <div className="max-w-2xl">
              <div className="mb-6">
                <div className="flex items-center gap-3 mb-3">
                  <span className="px-2.5 py-1 bg-stone-800/50 border border-stone-700/30 rounded-md text-[10px] font-bold uppercase tracking-widest text-zinc-300 shadow-xl backdrop-blur-md">
                    {config.status}
                  </span>
                  <span className="text-[11px] font-bold uppercase tracking-widest text-white/40">
                    Version {config.version}
                  </span>
                </div>
                <h1 className="text-5xl font-bold text-white tracking-tighter leading-none mb-2">
                  {mainTitle}
                </h1>
                <h2 className="text-lg font-bold text-white/70 tracking-tight">
                  {config.subtitle}
                </h2>
              </div>

              <p className="text-base text-white/60 mb-8 max-w-xl leading-relaxed font-medium">
                {config.description}
              </p>

              <div className="flex items-center gap-4">
                <TintedButton
                  size="lg"
                  shape="square"
                  tone={
                    isBanned
                      ? "risk"
                      : gameRunning
                        ? "risk"
                        : isLaunching
                          ? "accentHold"
                          : "accentSolid"
                  }
                  disabled={isDisabled}
                  aria-busy={isLaunching}
                  onClick={gameRunning ? handleClose : handleLaunch}
                  className="!min-w-[12rem] !justify-center !gap-3 !px-8 !text-center"
                >
                  {isLaunching && (
                    <span className="inline-flex h-3.5 w-3.5 shrink-0 border-2 border-blue-200/35 border-t-white rounded-full animate-spin" />
                  )}
                  <span className="text-center leading-tight">
                    {isBanned
                      ? "Banned"
                      : isLaunching
                        ? "Mounting…"
                        : gameRunning
                          ? "End session"
                          : "Launch game"}
                  </span>
                </TintedButton>
              </div>
              {isBanned && (
                <p className="mt-3 text-sm text-red-300/90 font-medium max-w-xl">
                  {banReason}
                </p>
              )}
            </div>
          </div>

        </div>
      </motion.div>

      <AnimatePresence>
        {(launchStatus === "starting" ||
          launchStatus === "loading" ||
          launchStatus === "success") && (
            <LaunchModal
              key="launch-overlay"
              status={launchStatus}
              errorMessage={launchErrorMessage}
            />
          )}
      </AnimatePresence>

      {showDeletionModal && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-black/60 backdrop-blur-xl border border-white/10 rounded-xl p-6 max-w-md w-full mx-4 shadow-2xl">
            <div className="text-center">
              <div className="w-16 h-16 mx-auto mb-4 bg-Zeva-error/20 rounded-full flex items-center justify-center">
                <Trash2 className="w-8 h-8 text-Zeva-error" />
              </div>

              <h3 className="text-xl font-bold text-white mb-2">
                Deleting Files
              </h3>

              <p className="text-gray-400 mb-4">
                Removing existing files before redownload...
              </p>

              <div className="mb-4">
                <div className="flex justify-between text-sm text-gray-400 mb-2">
                  <span>Progress</span>
                  <span>
                    {deletionProgress.current} / {deletionProgress.total}
                  </span>
                </div>

                <div className="w-full bg-gray-700 rounded-full h-2 mb-2">
                  <div
                    className="bg-Zeva-error h-2 rounded-full transition-all duration-300"
                    style={{
                      width: `${deletionProgress.total > 0
                        ? (deletionProgress.current /
                          deletionProgress.total) *
                        100
                        : 0
                        }%`,
                    }}
                  />
                </div>

                {deletionProgress.currentFile && (
                  <p className="text-sm text-gray-500 truncate">
                    Deleting: {deletionProgress.currentFile}
                  </p>
                )}
              </div>

              <div className="flex items-center justify-center gap-2 text-gray-400">
                <div className="w-4 h-4 border-2 border-Zeva-error border-t-transparent rounded-full animate-spin" />
                <span className="text-sm">Please wait...</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {showDownloadModal && (
        <DownloadModal
          files={filesToDownload}
          buildPath={currentBuildPath}
          onComplete={handleDownloadComplete}
          onCancel={handleDownloadCancel}
        />
      )}

      {showDeleteConfirm && (
        <DeleteModal
          buildData={buildData}
          isDeleting={isDeleting}
          onCancel={() => setShowDeleteConfirm(false)}
          onConfirm={handleDelete}
        />
      )}

      {showSettings && (
        <SettingsModal
          bubbleWrapBuilds={bubbleWrapBuilds}
          resetOnRelease={resetOnRelease}
          onToggleBubbleWrap={toggleBubbleWrapBuilds}
          onToggleResetOnRelease={toggleResetOnRelease}
          onClose={() => setShowSettings(false)}
        />
      )}
    </div>
  );
}
