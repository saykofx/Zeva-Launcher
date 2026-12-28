import { useState, useRef, useEffect } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { createSettingsArray } from "../../lib/configurations";
import { useAuth } from "../hooks/useAuth";
import { SettingsState } from "./sections/temporary";
import { SettingItem } from "./sections/settings/SettingItem";
import { Loader2, Upload, ImageIcon } from "lucide-react";
import { useSettingsStore } from "../../store/settings";
import { invoke } from "@tauri-apps/api/core";
import { open } from "@tauri-apps/plugin-dialog";
import { ProfileSection } from "./sections/settings/selections/ProfileSelection";
import { navigationItems } from "./sections/temporary";
import type { User } from "../types/user";
import { SegmentedControl } from "../components/ui/segmented-control";
import { Palette } from "lucide-react";
import {
  BUILTIN_BACKGROUND,
  DEFAULT_BACKGROUND,
  isCustomBackground,
  resolveBackgroundSource,
} from "../../lib/background";

function isUserReady(u: ReturnType<typeof useAuth>): u is User {
  return u !== null && typeof u === "object" && !("loading" in u);
}

export default function SettingsPage() {
  const [activeSection, setActiveSection] = useState("profile");
  const [savingKey, setSavingKey] = useState<string | null>(null);
  const [backgroundError, setBackgroundError] = useState<string | null>(null);

  const user = useAuth();
  const settingsStore = useSettingsStore();
  const customBackgroundPreview = resolveBackgroundSource(settingsStore.background);

  const contentRef = useRef<HTMLDivElement>(null);

  const activeMeta = navigationItems.find((i) => i.id === activeSection);

  useEffect(() => {
    contentRef.current?.scrollTo({ top: 0, behavior: "smooth" });
  }, [activeSection]);

  const updateSetting = async (key: keyof SettingsState, value: boolean) => {
    setSavingKey(String(key));
    try {
      switch (key) {
        case "alwaysOnTop":
          settingsStore.setAlwaysOnTop(value);
          await invoke("set_always_on_top", { alwaysOnTop: value });
          break;
      }
    } catch (err) {
      console.error(err);
      settingsStore.setAlwaysOnTop(!value);
    } finally {
      setSavingKey(null);
    }
  };

  const settingsArray = createSettingsArray({
    alwaysOnTop: settingsStore.alwaysOnTop,
  });

  const pickCustomBackground = async () => {
    setBackgroundError(null);
    try {
      const selected = await open({
        multiple: false,
        title: "Choose an image or GIF",
        filters: [
          {
            name: "Images",
            extensions: ["png", "jpg", "jpeg", "webp", "gif", "bmp"],
          },
        ],
      });

      if (typeof selected === "string" && selected.trim()) {
        const installedPath = await invoke<string>("install_custom_background", {
          sourcePath: selected,
        });
        settingsStore.setBackground(installedPath);
      }
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : "Could not set custom background.";
      setBackgroundError(message);
      console.warn("Background picker failed:", error);
    }
  };

  const renderContent = () => {
    if (!isUserReady(user)) return null;

    switch (activeSection) {
      case "profile":
        return <ProfileSection user={user} />;
      case "preferences":
        return (
          <div className="space-y-6">
            <div className="rounded-2xl border border-white/[0.08] bg-black/30 p-8 backdrop-blur-md">
              <div>
                <h2 className="text-xl font-bold tracking-tight text-white">
                  Launcher
                </h2>
                <p className="mt-1.5 text-sm text-stone-400">
                  Manage window behavior and startup preferences.
                </p>
              </div>
              <div className="mt-8 space-y-3">
                {settingsArray.map((setting) => (
                  <SettingItem
                    key={setting.key}
                    setting={setting}
                    disabled={savingKey === setting.key}
                    onToggle={(key, value) =>
                      updateSetting(key as keyof SettingsState, value)
                    }
                  />
                ))}
              </div>
            </div>
          </div>
        );
      case "appearance":
        return (
          <div className="space-y-8">
            <div className="relative overflow-hidden rounded-2xl border border-white/[0.08] bg-black/30 p-8 backdrop-blur-md">
              <div className="relative z-10 flex items-start justify-between">
                <div>
                  <h2 className="text-xl font-bold tracking-tight text-white">
                    Experience
                  </h2>
                  <p className="mt-1.5 max-w-sm text-sm leading-relaxed text-stone-400">
                    Personalize your launcher with immersive themes.
                  </p>
                </div>
                <div className="rounded-xl bg-white/[0.03] p-2.5">
                  <Palette className="h-5 w-5 text-white/40" />
                </div>
              </div>

              <div className="mt-10 space-y-4">
                <button
                  type="button"
                  onClick={() => settingsStore.setBackground(BUILTIN_BACKGROUND)}
                  className={`group relative block w-full overflow-hidden rounded-xl border transition-all duration-300 ${
                    settingsStore.background === BUILTIN_BACKGROUND
                      ? "border-white/40 ring-2 ring-white/10 ring-offset-2 ring-offset-black/20"
                      : "border-white/[0.08] hover:border-white/20"
                  }`}
                >
                  <img
                    src={BUILTIN_BACKGROUND}
                    alt="Zeva"
                    className="h-32 w-full object-cover transition-transform duration-700 group-hover:scale-105"
                  />
                  {settingsStore.background === BUILTIN_BACKGROUND && (
                    <div className="absolute right-2 top-2 rounded-full bg-white px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-black">
                      Active
                    </div>
                  )}
                </button>

                <div
                  className={`rounded-xl border p-4 transition-all duration-300 ${
                    isCustomBackground(settingsStore.background)
                      ? "border-white/40 ring-2 ring-white/10 ring-offset-2 ring-offset-black/20"
                      : "border-white/[0.08]"
                  }`}
                >
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <p className="text-sm font-semibold text-white">
                        Custom image or GIF
                      </p>
                      <p className="mt-1 text-xs text-stone-500">
                        Pick any image or animated GIF for your background.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={pickCustomBackground}
                      className="inline-flex items-center gap-2 rounded-lg border border-white/15 bg-white/[0.06] px-3 py-2 text-xs font-semibold uppercase tracking-wider text-white transition-colors hover:bg-white/[0.1]"
                    >
                      <Upload className="h-4 w-4" />
                      Browse
                    </button>
                  </div>

                  {backgroundError && (
                    <p className="mt-3 rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-300">
                      {backgroundError}
                    </p>
                  )}

                  {isCustomBackground(settingsStore.background) &&
                    customBackgroundPreview && (
                      <div className="mt-4 overflow-hidden rounded-lg border border-white/10">
                        <img
                          src={customBackgroundPreview}
                          alt="Custom background"
                          className="h-32 w-full object-cover"
                        />
                        <div className="flex items-center justify-between gap-2 border-t border-white/10 bg-black/40 px-3 py-2">
                          <span className="inline-flex items-center gap-2 truncate text-[11px] text-stone-400">
                            <ImageIcon className="h-3.5 w-3.5 shrink-0" />
                            <span className="truncate">
                              {settingsStore.background.split(/[/\\]/).pop()}
                            </span>
                          </span>
                          <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-black">
                            Active
                          </span>
                        </div>
                      </div>
                    )}
                </div>

                <button
                  type="button"
                  onClick={() => settingsStore.setBackground(DEFAULT_BACKGROUND)}
                  className={`flex w-full items-center justify-center gap-2 rounded-xl border py-3 text-[11px] font-bold uppercase tracking-[0.2em] transition-colors duration-300 ${
                    settingsStore.background === DEFAULT_BACKGROUND
                      ? "border-white/40 text-white"
                      : "border-white/[0.08] text-stone-500 hover:text-stone-300"
                  }`}
                >
                  <span className="h-3 w-3 rounded-full border border-white/20 bg-black" />
                  Black background
                </button>
              </div>
            </div>
          </div>
        );
      default:
        return null;
    }
  };

  if (user === null) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-2 p-8 font-sans text-center">
        <p className="text-sm text-stone-400">Sign in to open settings.</p>
      </div>
    );
  }

  if (!isUserReady(user)) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-3 p-8 font-sans">
        <Loader2 className="h-6 w-6 animate-spin text-stone-500" />
        <p className="text-sm text-stone-500">Loading settings…</p>
      </div>
    );
  }

  return (
    <div className="flex h-full min-h-0 flex-col bg-transparent font-sans">
      <div className="shrink-0 px-6 pb-6 pt-8 text-center lg:px-10">
        <h1 className="bg-gradient-to-b from-white to-white/40 bg-clip-text text-2xl font-bold tracking-tight text-transparent sm:text-3xl">
          Settings
        </h1>

        <div className="mt-7 flex justify-center">
          <SegmentedControl
            aria-label="Settings sections"
            value={activeSection}
            onChange={setActiveSection}
            options={navigationItems.map((item) => ({
              value: item.id,
              label: item.title,
            }))}
          />
        </div>

        <div className="mt-3 min-h-[2.5rem]">
          <AnimatePresence mode="wait">
            {activeMeta ? (
              <motion.p
                key={activeSection}
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -3 }}
                transition={{ duration: 0.18, ease: [0.25, 0.1, 0.1, 1] }}
                className="mx-auto max-w-md text-center text-[11px] font-medium uppercase tracking-widest text-white/30"
              >
                {activeMeta.description}
              </motion.p>
            ) : null}
          </AnimatePresence>
        </div>
      </div>

      <div
        ref={contentRef}
        id="settings-panel"
        role="tabpanel"
        aria-labelledby={`settings-tab-${activeSection}`}
        className="min-h-0 flex-1 overflow-y-auto overscroll-contain border-t border-white/[0.05] px-6 py-6 lg:px-10 lg:py-8"
      >
        <div className="mx-auto max-w-2xl pb-8">
          <AnimatePresence mode="wait">
            <motion.div
              key={activeSection}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.18, ease: [0.25, 0.1, 0.1, 1] }}
            >
              {renderContent()}
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}
