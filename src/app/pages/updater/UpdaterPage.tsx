import React, { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { check, type Update } from "@tauri-apps/plugin-updater";
import { relaunch } from "@tauri-apps/plugin-process";
import { motion, AnimatePresence } from "framer-motion";
import { Loader2, AlertTriangle, Check, XCircle } from "lucide-react";
import { createPortal } from "react-dom";
import Frame from "../../frame";

type UpdaterPhase = "checking" | "found" | "downloading" | "done" | "error" | "latest";

export default function UpdaterPage() {
  const [phase, setPhase] = useState<UpdaterPhase>("checking");
  const [progress, setProgress] = useState(0);
  const [newVersion, setNewVersion] = useState<string | null>(null);
  const [pendingUpdate, setPendingUpdate] = useState<Update | null>(null);
  const [errorMessage, setErrorMessage] = useState<string>("");
  const [exiting, setExiting] = useState(false);

  const initializationPerformed = useRef(false);
  const navigationHook = useNavigate();

  const formatError = (value: unknown) => {
    if (typeof value === "string") return value;
    if (value instanceof Error) return value.message || value.toString();
    if (value && typeof value === "object") {
      const record = value as Record<string, unknown>;
      if (typeof record.message === "string") return record.message;
      if (typeof record.error === "string") return record.error;
      if (typeof record.code === "string" && typeof record.reason === "string") return `${record.code}: ${record.reason}`;
      try {
        return JSON.stringify(value);
      } catch {
        return String(value);
      }
    }
    return String(value);
  };

  const triggerExitAndNavigate = (path: string, delay: number) => {
    setTimeout(() => {
      setExiting(true);
      setTimeout(() => navigationHook(path), 600);
    }, delay);
  };

  const handleUpdateExecution = async () => {
    if (!pendingUpdate) return;

    try {
      setPhase("downloading");
      let bytesDownloaded = 0;
      let totalContentSize = 0;

      await pendingUpdate.downloadAndInstall((notification) => {
        switch (notification.event) {
          case "Started":
            totalContentSize = notification.data?.contentLength ?? 0;
            break;
          case "Progress":
            bytesDownloaded += notification.data?.chunkLength ?? 0;
            setProgress(totalContentSize > 0 ? Math.round((bytesDownloaded / totalContentSize) * 100) : 0);
            break;
          case "Finished":
            setProgress(100);
            break;
        }
      });

      setPhase("done");
      await new Promise((resolve) => setTimeout(resolve, 1000));
      await relaunch();
    } catch (error: any) {
      console.error("[Updater] Update Execution Failed: ", error);
      setErrorMessage(formatError(error));
      setPhase("error");
      triggerExitAndNavigate("/", 10000); // Wait longer so they can read it
    }
  };

  useEffect(() => {
    if (initializationPerformed.current) return;
    initializationPerformed.current = true;

    const performSystemCheck = async () => {
      try {
        const updateInstance = await check();

        if (!updateInstance) {
          setPhase("latest");
          triggerExitAndNavigate("/", 3000);
          return;
        }

        setNewVersion(updateInstance.version);
        setPendingUpdate(updateInstance);
        setPhase("found");
      } catch (error: any) {
        console.error("[Updater] Update Check Failed: ", error);
        setErrorMessage(formatError(error));
        setPhase("error");
        triggerExitAndNavigate("/", 10000);
      }
    };

    performSystemCheck();
  }, []);

  const viewConfiguration: Record<
    UpdaterPhase,
    { icon: React.ReactNode; title: string; subtitle: string; iconBg: string; iconBorder: string; titleColor: string }
  > = {
    checking: {
      icon: <Loader2 className="w-10 h-10 animate-spin text-zinc-400" strokeWidth={1.5} />,
      title: "Checking for updates",
      subtitle: "Please wait while we verify your version.",
      iconBg: "bg-zinc-500/[0.04]",
      iconBorder: "border-zinc-500/20",
      titleColor: "text-zinc-100",
    },
    found: {
      icon: <AlertTriangle className="w-10 h-10 text-amber-500" strokeWidth={1.5} />,
      title: "Update Found",
      subtitle: `A new version (${newVersion || "..."}) is available. Please update to continue using Zeva.`,
      iconBg: "bg-amber-500/[0.06]",
      iconBorder: "border-amber-500/30",
      titleColor: "text-amber-500",
    },
    downloading: {
      icon: <Loader2 className="w-10 h-10 animate-spin text-blue-400" strokeWidth={1.5} />,
      title: "Downloading Update",
      subtitle: `Fetching files: ${progress}% completed`,
      iconBg: "bg-blue-500/[0.06]",
      iconBorder: "border-blue-500/30",
      titleColor: "text-blue-400",
    },
    done: {
      icon: <Check className="w-10 h-10 text-emerald-500" strokeWidth={1.5} />,
      title: "Update Complete",
      subtitle: "Restarting the launcher.",
      iconBg: "bg-emerald-500/[0.06]",
      iconBorder: "border-emerald-500/30",
      titleColor: "text-emerald-500",
    },
    latest: {
      icon: <Check className="w-10 h-10 text-zinc-400" strokeWidth={1.5} />,
      title: "Up to date",
      subtitle: "You are running the latest version.",
      iconBg: "bg-zinc-500/[0.04]",
      iconBorder: "border-zinc-500/20",
      titleColor: "text-zinc-100",
    },
    error: {
      icon: <XCircle className="w-10 h-10 text-rose-500" strokeWidth={1.5} />,
      title: "Update Failed",
      subtitle: errorMessage ? errorMessage : "An error occurred during the update.",
      iconBg: "bg-rose-500/[0.06]",
      iconBorder: "border-rose-500/30",
      titleColor: "text-rose-500",
    },
  };

  const activeState = viewConfiguration[phase];

  if (typeof document === "undefined") return null;

  return createPortal(
    <AnimatePresence>
      {!exiting && (
        <motion.div
          className="fixed inset-0 z-[9999] flex items-center justify-center font-sans bg-black/30 backdrop-blur-2xl"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.5, ease: "easeInOut" }}
        >
          <div className="absolute top-0 left-0 right-0 z-50">
            <Frame />
          </div>

          <AnimatePresence mode="wait">
            <motion.div
              key={phase}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 8 }}
              transition={{ duration: 0.2 }}
              className="relative z-10 w-[24rem] max-w-[calc(100vw-2rem)] rounded-md border border-white/[0.14] bg-black/35 p-8 shadow-[0_30px_80px_-28px_rgba(0,0,0,0.7)] flex flex-col items-center text-center"
            >
              <div
                className={`w-24 h-24 mb-6 rounded-[1.25rem] border-2 flex items-center justify-center transition-colors duration-500 ${activeState.iconBg} ${activeState.iconBorder}`}
              >
                {activeState.icon}
              </div>

              <div className="flex flex-col items-center gap-3 mb-8">
                <h1 className={`text-[22px] font-bold tracking-tight ${activeState.titleColor}`}>
                  {activeState.title}
                </h1>
                <p className="text-[13px] text-zinc-400 leading-relaxed max-w-[90%]">
                  {activeState.subtitle}
                </p>
              </div>

              <div className="w-full flex flex-col items-center justify-center min-h-[44px]">
                {phase === "found" && (
                  <motion.button
                    initial={{ opacity: 0, y: 5 }}
                    animate={{ opacity: 1, y: 0 }}
                    onClick={handleUpdateExecution}
                    className="w-full py-3 px-6 rounded-xl bg-white/10 hover:bg-white/15 border border-white/5 active:scale-[0.98] transition-all text-white font-medium text-[13px]"
                  >
                    Download Update
                  </motion.button>
                )}

                {phase === "downloading" && (
                  <div className="w-full h-1.5 rounded-full bg-white/10 overflow-hidden">
                    <motion.div
                      className="h-full bg-blue-500 rounded-full"
                      animate={{ width: `${progress}%` }}
                      transition={{ ease: "easeOut", duration: 0.2 }}
                    />
                  </div>
                )}
              </div>
            </motion.div>
          </AnimatePresence>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  );
}
