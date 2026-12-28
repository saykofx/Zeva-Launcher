import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { X, CheckCircle, XCircle } from "lucide-react";
import { createPortal } from "react-dom";
import { importBuild, type ImportResult } from "../../../utils/build";
import { getSplashBmpPath } from "../../../utils/buildUtils";
import { isGameVersionSupported, SUPPORTED_VERSIONS_LABEL } from "../../../utils/versions";
import { useBuildStore } from "../../../../store/build";
import { TintedButton } from "../../../components/ui/tinted-button";

export function ImportModal({ onClose }: { onClose: () => void }) {
  const [buildInfo, setBuildInfo] = useState<ImportResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [importing, setImporting] = useState(false);
  const addBuild = useBuildStore((s) => s.addBuild);

  const isVersionSupported = buildInfo && isGameVersionSupported(buildInfo.version);

  const handleImport = async () => {
    setLoading(true);
    try {
      const importResult = await importBuild();
      if (importResult) {
        setBuildInfo(importResult);
      }
    } catch (error) {
      console.error("Failed to import build:", error);
    } finally {
      setLoading(false);
    }
  };

  const handleContinue = async () => {
    if (!buildInfo || !isVersionSupported) return;

    setImporting(true);
    try {
      const statusMap: Record<string, string> = {
        "16.50": "Public",
        "18.40": "Public",
      };

      const splashPath = getSplashBmpPath(buildInfo.path);

      const newBuild = {
        id: buildInfo.version,
        title: buildInfo.title,
        subtitle: `Version ${buildInfo.version}`,
        version: buildInfo.version,
        status: statusMap[buildInfo.version] || "Public",
        description: `Imported ${buildInfo.title} build`,
        releaseDate: new Date().toLocaleDateString(),
        shortTitle: buildInfo.season,
        size: buildInfo.size,
        initials: buildInfo.season,
        color:
          buildInfo.version === "Unknown"
            ? "from-gray-600 to-gray-700"
            : "from-green-600 to-blue-700",
        path: buildInfo.path,
        splash: splashPath,
        shipping: buildInfo.shipping,
      };

      addBuild(newBuild);
      await new Promise((resolve) => setTimeout(resolve, 1000));
      onClose();
    } catch (error) {
      console.error("Failed to add build:", error);
    } finally {
      setImporting(false);
    }
  };

  if (typeof document === "undefined") return null;

  return createPortal(
    <AnimatePresence>
      <motion.div
        className="fixed inset-0 z-50 flex items-center justify-center bg-black/20 backdrop-blur-2xl font-sans"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.15 }}
        onClick={onClose}
      >
        <motion.div
          className="relative w-[32rem] max-w-[calc(100vw-2rem)] rounded-md border border-white/[0.14] bg-black/35 backdrop-blur-2xl p-6 shadow-[0_30px_80px_-28px_rgba(0,0,0,0.7)]"
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 8 }}
          transition={{ duration: 0.2 }}
          onClick={(e) => e.stopPropagation()}
        >
          <div className="mb-5 flex items-start justify-between gap-3">
            <h2 className="text-lg font-semibold tracking-tight text-white">
              Import Installation
            </h2>
            <button
              type="button"
              onClick={onClose}
              disabled={importing}
              className="rounded-md p-1.5 text-zinc-500 transition-colors hover:bg-white/[0.06] hover:text-white"
            >
              <X className="h-5 w-5" strokeWidth={2} />
            </button>
          </div>

          <div className="mb-6 space-y-3">
            <p className="text-sm leading-relaxed text-zinc-400">
              Locate the directory containing your game files. Ensure the path
              contains both the{" "}
              <code className="rounded border border-white/[0.08] bg-white/[0.06] px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-widest text-sky-400">
                FortniteGame
              </code>{" "}
              and{" "}
              <code className="rounded border border-white/[0.08] bg-white/[0.06] px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-widest text-sky-400">
                Engine
              </code>{" "}
              folders.
            </p>
          </div>

          <div className="mb-6">
            <label className="mb-2 block px-0.5 text-[10px] font-semibold uppercase tracking-[0.2em] text-zinc-500">
              {buildInfo ? "System Identification" : "Target Path"}
            </label>

            <div
              className={`rounded-md border px-4 py-3 text-sm transition-colors ${
                buildInfo
                  ? isVersionSupported
                    ? "border-emerald-500/30 bg-emerald-500/[0.04] text-emerald-200/90"
                    : "border-red-500/30 bg-red-500/[0.04] text-red-300"
                  : "border-white/[0.10] bg-transparent text-zinc-400"
              }`}
            >
              {buildInfo ? (
                <div className="space-y-2">
                  <div className="flex items-center gap-2">
                    {isVersionSupported ? (
                      <CheckCircle className="h-4 w-4 shrink-0 text-emerald-400" />
                    ) : (
                      <XCircle className="h-4 w-4 shrink-0 text-red-400" />
                    )}
                    <span
                      className={`font-medium ${
                        isVersionSupported ? "text-emerald-200" : "text-red-300"
                      }`}
                    >
                      {buildInfo.title}
                    </span>
                  </div>

                  <div className="ml-6 space-y-1 text-xs text-zinc-400">
                    <div>
                      Version:{" "}
                      <span className="text-zinc-200">{buildInfo.version}</span>
                    </div>
                    <div>
                      Season:{" "}
                      <span className="text-zinc-200">{buildInfo.season}</span>
                    </div>
                    <div className="truncate font-mono text-[11px] text-zinc-500">
                      Path: {buildInfo.path}
                    </div>

                    {!isVersionSupported && (
                      <div className="mt-3 rounded-md border border-red-500/20 bg-red-500/[0.06] p-3">
                        <p className="mb-1 text-sm font-medium text-red-400">
                          Unsupported version
                        </p>
                        <p className="text-xs text-red-400/80">
                          Supported versions: {SUPPORTED_VERSIONS_LABEL}.
                        </p>
                      </div>
                    )}
                  </div>
                </div>
              ) : (
                "No folder selected"
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <TintedButton
              type="button"
              tone="solidNeutral"
              shape="square"
              size="md"
              onClick={onClose}
              disabled={importing}
              className="text-[11px] font-semibold uppercase tracking-widest"
            >
              Discard
            </TintedButton>

            <div className="flex flex-wrap gap-2">
              <TintedButton
                type="button"
                tone="solidMuted"
                shape="square"
                size="md"
                onClick={handleImport}
                disabled={loading || importing}
                className="min-w-[5.5rem] text-[11px] font-semibold uppercase tracking-widest"
              >
                {loading ? (
                  <span className="inline-block h-3.5 w-3.5 animate-spin rounded-full border-2 border-white/25 border-t-white" />
                ) : null}
                <span>{loading ? "Scanning…" : "Search"}</span>
              </TintedButton>

              <TintedButton
                type="button"
                tone="solidAccent"
                shape="square"
                size="md"
                onClick={handleContinue}
                disabled={!buildInfo || importing || !isVersionSupported}
                className="min-w-[5.5rem] text-[11px] font-semibold uppercase tracking-widest"
              >
                {importing ? (
                  <span className="inline-block h-3.5 w-3.5 animate-spin rounded-full border-2 border-white/25 border-t-white" />
                ) : null}
                <span>{importing ? "Mounting…" : "Confirm"}</span>
              </TintedButton>
            </div>
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
    ,
    document.body
  );
}
