import { Plus, HardDrive, ChevronRight, Trash2 } from "lucide-react";
import { useState, useEffect, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { ImportModal } from "./ImportModal";
import { useBuildStore } from "../../../../store/build";
import { useSettingsStore } from "../../../../store/settings";
import {
  handleSplashError,
  SPLASH_FALLBACK,
} from "../../../utils/splashImage";
import { SegmentedControl } from "../../../components/ui/segmented-control";
import { TintedButton } from "../../../components/ui/tinted-button";

interface BuildsProps {
  onBuildClick?: (buildId: string) => void;
}

const listVariants = {
  hidden: {},
  show: {
    transition: { staggerChildren: 0.038, delayChildren: 0.05 },
  },
};

const rowVariants = {
  hidden: { opacity: 0, y: 11 },
  show: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.4, ease: [0.22, 1, 0.36, 1] as const },
  },
};

const cardVariants = {
  hidden: { opacity: 0, y: 14, scale: 0.985 },
  show: {
    opacity: 1,
    y: 0,
    scale: 1,
    transition: { duration: 0.42, ease: [0.19, 1, 0.32, 1] as const },
  },
};

const gridContainerVariants = {
  hidden: { opacity: 0, x: 16, skewX: "0.6deg" },
  show: {
    opacity: 1,
    x: 0,
    skewX: "0deg",
    transition: { staggerChildren: 0.045, delayChildren: 0.04, duration: 0.32 },
  },
};

function BuildSplashImage({
  src,
  alt,
  className,
}: {
  src: string;
  alt: string;
  className: string;
}) {
  const [displaySrc, setDisplaySrc] = useState(SPLASH_FALLBACK);

  useEffect(() => {
    let active = true;

    if (!src || src === SPLASH_FALLBACK) {
      setDisplaySrc(SPLASH_FALLBACK);
      return () => {
        active = false;
      };
    }

    const image = new Image();
    image.decoding = "async";
    image.onload = () => {
      if (active) setDisplaySrc(src);
    };
    image.onerror = () => {
      if (active) setDisplaySrc(SPLASH_FALLBACK);
    };
    image.src = src;

    return () => {
      active = false;
    };
  }, [src]);

  return (
    <img
      src={displaySrc}
      alt={alt}
      className={className}
      loading="eager"
      decoding="async"
      fetchPriority="high"
      onError={handleSplashError}
    />
  );
}

export function Builds({ onBuildClick }: BuildsProps) {
  const viewMode = useSettingsStore((s) => s.viewMode);
  const setViewMode = useSettingsStore((s) => s.setViewMode);
  const [mounted, setMounted] = useState(false);
  const [, setHoveredItem] = useState<string | null>(null);
  const [showModal, setShowModal] = useState(false);

  const importedBuilds = useBuildStore((s) => s.builds);
  const availableBuilds = useMemo(
    () =>
      importedBuilds.map((b) => ({
        ...b,
        status: b.status ?? "Imported",
      })),
    [importedBuilds]
  );

  const totalBuilds = availableBuilds.length;

  useEffect(() => {
    setMounted(true);
  }, []);

  const handleBuildClick = (buildId: string) => {
    console.log("Build clicked:", buildId);
    if (onBuildClick && typeof onBuildClick === "function") {
      onBuildClick(buildId);
    } else {
      console.log("No build click handler provided for build:", buildId);
    }
  };

  const handleModalClose = () => {
    setShowModal(false);
  };

  const removeBuild = useBuildStore((s) => s.removeBuild);
  const handleRemoveBuild = (buildId: string, buildTitle: string) => {
    const ok = window.confirm(
      `Remove "${buildTitle}" from the launcher?\n\nThis will NOT delete any game files. You can import it again later.`
    );
    if (!ok) return;
    removeBuild(buildId);
  };

  if (!mounted) {
    return (
      <div className="min-h-screen text-white select-none font-sans">
        <div className="container mx-auto px-6 py-6">
          <div className="animate-pulse space-y-4">
            <div className="h-8 bg-stone-800/80 rounded-lg w-48" />
            <div className="space-y-2">
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-16 bg-stone-800/60 rounded-xl" />
              ))}
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="text-white select-none font-sans">
      {showModal && <ImportModal onClose={handleModalClose} />}
      <div className="container mx-auto px-6 py-6">
        <motion.div
          className="flex flex-wrap gap-y-4 justify-between items-center mb-2"
          initial={{ opacity: 0, y: 7 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.38, ease: [0.22, 1, 0.36, 1] }}
        >
          <div className="flex flex-wrap items-center gap-x-5 gap-y-3 min-w-0">
            <div>
              <h1 className="text-xl font-bold text-white tracking-tight">
                Installed Builds
              </h1>
              <p className="text-gray-500 text-xs mt-0.5">
                {totalBuilds} build{totalBuilds !== 1 ? "s" : ""} detected
              </p>
            </div>

            <SegmentedControl
              aria-label="View layout"
              value={viewMode}
              onChange={setViewMode}
              options={[
                { value: "list", label: "List" },
                { value: "grid", label: "Grid" },
              ]}
            />
          </div>

          <TintedButton
            type="button"
            tone="surface"
            size="sm"
            onClick={() => setShowModal(true)}
            className="shrink-0 min-w-[6.25rem] font-semibold tracking-wide"
          >
            <Plus strokeWidth={2} />
            Import
          </TintedButton>
        </motion.div>

        <motion.div
          className="overflow-hidden mt-5"
          initial={{
            clipPath: "polygon(0% 100%, 100% 100%, 100% 100%, 0% 100%)",
          }}
          animate={{
            clipPath: "polygon(0% 0%, 100% 0%, 100% 100%, 0% 100%)",
          }}
          transition={{ duration: 0.72, ease: [0.14, 1, 0.26, 1] }}
        >
          {totalBuilds === 0 ? (
            <motion.div
              className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-white/10 bg-white/[0.015] py-16 text-center"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.2, duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
            >
              <div className="w-16 h-16 mx-auto mb-4 bg-gray-800/60 rounded-2xl flex items-center justify-center border border-gray-700/50">
                <HardDrive className="w-8 h-8 text-gray-400" />
              </div>
              <h3 className="text-xl font-semibold text-gray-200 mb-1.5">
                No builds imported
              </h3>
              <p className="text-gray-500 mb-6 text-sm">
                Import your first Zeva installation to get started
              </p>
              <TintedButton
                type="button"
                tone="surface"
                size="sm"
                onClick={() => setShowModal(true)}
                className="font-semibold tracking-wide"
              >
                <Plus strokeWidth={2} />
                Import a build
              </TintedButton>
            </motion.div>
          ) : (
            <AnimatePresence mode="wait" initial={false}>
              {viewMode === "list" ? (
                <motion.div
                  key="list"
                  initial={{ opacity: 0, x: -16, skewX: "-0.6deg" }}
                  animate={{ opacity: 1, x: 0, skewX: "0deg" }}
                  exit={{ opacity: 0, x: 14, filter: "blur(3px)" }}
                  transition={{ duration: 0.32, ease: [0.28, 0.12, 0.12, 1] }}
                  className="space-y-1"
                >
                  <div className="grid grid-cols-8 gap-6 px-6 py-3 text-[10px] text-gray-500 font-bold uppercase tracking-widest border-b border-white/5">
                    <div className="col-span-5">Installation Path</div>
                    <div className="col-span-2 text-end">Disk Size</div>
                    <div className="col-span-1"></div>
                  </div>

                  <motion.div
                    variants={listVariants}
                    initial="hidden"
                    animate="show"
                  >
                    {availableBuilds.map((build) => {
                      return (
                        <motion.div
                          key={build.id}
                          variants={rowVariants}
                          className="grid grid-cols-8 gap-6 px-6 py-4 bg-stone-900/10 hover:bg-stone-800/20 group rounded-xl cursor-pointer border border-transparent hover:border-stone-700/30 shadow-2xl backdrop-blur-sm mt-1"
                          onMouseEnter={() => setHoveredItem(build.id)}
                          onMouseLeave={() => setHoveredItem(null)}
                          onClick={() => handleBuildClick(build.id)}
                        >
                          <div className="col-span-5 flex items-center gap-3">
                            <div className="w-12 h-12 rounded-lg overflow-hidden bg-gray-800/60 flex-shrink-0 border border-gray-700/50">
                              <BuildSplashImage
                                src="/banner.jpg"
                                alt={build.title}
                                className="w-full h-full object-cover"
                              />
                            </div>
                            <div className="min-w-0">
                              <h3 className="font-bold text-white text-sm tracking-tight truncate">
                                {build.title}
                              </h3>
                              <div className="flex items-center gap-2 mt-0.5">
                                <span className="text-[10px] font-bold text-gray-500 uppercase tracking-tighter">
                                  Build {build.version}
                                </span>
                                {build.status && (
                                  <span className="text-[9px] font-bold uppercase tracking-widest px-2 py-0.5 rounded-md bg-white/5 text-gray-400 border border-white/5">
                                    {build.status}
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>

                          <div className="col-span-2 flex items-center justify-end text-gray-300 font-medium">
                            <HardDrive className="w-3 h-3 mr-1 text-gray-400" />
                            {build.size}
                          </div>

                          <div className="col-span-1 flex items-center justify-end">
                            <div className="flex items-center gap-2 opacity-0 group-hover:opacity-100 transition-opacity duration-200">
                              <button
                                type="button"
                                title="Remove from launcher"
                                className="flex items-center justify-center rounded-md p-1.5 text-gray-400 hover:text-red-300 hover:bg-red-500/[0.08] transition-colors"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleRemoveBuild(build.id, build.title);
                                }}
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>

                              <button
                                type="button"
                                title="Open details"
                                className="flex items-center gap-1 text-sm text-gray-400 hover:text-gray-200 transition-colors"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleBuildClick(build.id);
                                }}
                              >
                                <ChevronRight className="w-3 h-3" />
                              </button>
                            </div>
                          </div>
                        </motion.div>
                      );
                    })}
                  </motion.div>
                </motion.div>
              ) : (
                <motion.div
                  key="grid"
                  variants={gridContainerVariants}
                  initial="hidden"
                  animate="show"
                  exit={{ opacity: 0, x: -14, filter: "blur(3px)" }}
                  transition={{ ease: [0.28, 0.12, 0.12, 1] }}
                  className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-6 mb-6"
                >
                  {availableBuilds.map((build) => {
                    return (
                      <motion.div
                        key={build.id}
                        variants={cardVariants}
                        className="group cursor-pointer"
                        onMouseEnter={() => setHoveredItem(build.id)}
                        onMouseLeave={() => setHoveredItem(null)}
                        onClick={() => handleBuildClick(build.id)}
                      >
                          <div className="relative aspect-[3/4] rounded-xl overflow-hidden bg-stone-900/40 mb-4 border border-stone-800/30 group-hover:border-stone-700/50 shadow-2xl backdrop-blur-md">
                            <BuildSplashImage
                              src="/banner.jpg"
                              alt={build.title}
                              className="w-full h-full object-cover opacity-80 group-hover:opacity-100"
                            />

                            <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent opacity-60 group-hover:opacity-40 transition-all duration-400" />

                            {build.status && (
                              <div className="absolute top-3 left-3 px-2 py-1 rounded-md text-[9px] font-bold uppercase tracking-widest bg-stone-900/80 text-gray-300 border border-stone-700/30 backdrop-blur-md">
                                {build.status}
                              </div>
                            )}

                            <button
                              type="button"
                              title="Remove from launcher"
                              className="absolute top-3 right-3 opacity-0 group-hover:opacity-100 transition-opacity rounded-md p-2 bg-black/40 hover:bg-red-500/[0.12] border border-white/10 hover:border-red-500/30 text-gray-300 hover:text-red-200 backdrop-blur-md"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleRemoveBuild(build.id, build.title);
                              }}
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>

                          <div className="space-y-1.5 px-1">
                            <h3 className="font-bold text-white text-sm tracking-tight truncate">
                              {build.title}
                            </h3>
                            <div className="flex items-center justify-between text-[10px] font-bold text-gray-500 uppercase tracking-tighter">
                              <div className="flex items-center gap-1.5">
                                <HardDrive className="w-3 h-3 text-gray-600" />
                                {build.size}
                              </div>
                              <span className="text-gray-600">
                                v{build.version}
                              </span>
                            </div>
                          </div>
                        </motion.div>
                      );
                    })}
                </motion.div>
              )}
            </AnimatePresence>
          )}
        </motion.div>

        <div className="text-sm text-gray-500 border-t border-gray-800/50 pt-4 mt-6 flex justify-between items-center">
          <span>
            Showing {totalBuilds} build{totalBuilds !== 1 ? "s" : ""}
          </span>
          <span className="text-xs">
            {totalBuilds > 0 && `${totalBuilds} imported`}
          </span>
        </div>
      </div>
    </div>
  );
}
