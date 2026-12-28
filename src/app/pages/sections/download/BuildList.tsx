import type React from "react";
import { useState } from "react";
import { motion } from "framer-motion";
import { HardDrive } from "lucide-react";
import { DownloadStatus } from "./DownloadStatus";
import { SegmentedControl } from "../../../components/ui/segmented-control";
import { getDownloadBaseURL } from "../../../../lib/axios/client/config";

interface Build {
  version: string;
  isPrivate: boolean;
  v: string;
  zipUrl: string;
  normalUrl: string;
  splashUrl: string;
  status: "available" | "beta" | "stable";
  releaseDate: string;
  size: string;
  description: string;
}

export const BuildList: React.FC = () => {
  const [selectedBuild, setSelectedBuild] = useState<Build | null>(null);
  const [channel, setChannel] = useState<"all" | "stable">("all");
  const downloadBaseUrl = getDownloadBaseURL();

  const builds: Build[] = [
    {
      version: "Chapter 2 Season 6",
      v: "16.50",
      isPrivate: false,
      zipUrl: downloadBaseUrl,
      normalUrl: downloadBaseUrl,
      splashUrl: `${downloadBaseUrl}/16.50/Splash.bmp`,
      status: "stable",
      releaseDate: "2021-05-25",
      size: "40.00 GB",
      description: "Fortnite 16.50 — Chapter 2 Season 6",
    },
    {
      version: "Chapter 2 Season 8",
      v: "18.40",
      isPrivate: false,
      zipUrl: downloadBaseUrl,
      normalUrl: downloadBaseUrl,
      splashUrl: `${downloadBaseUrl}/18.40/Splash.bmp`,
      status: "stable",
      releaseDate: "2021-11-16",
      size: "45.00 GB",
      description: "Fortnite 18.40 — Chapter 2 Season 8",
    },
  ];

  const visibleBuilds =
    channel === "all"
      ? builds
      : builds.filter((b) => b.status === "stable");

  return (
    <div className="p-2 font-sans">
      <div className="max-w-7xl mx-auto">
        <div className="flex-1">
          <motion.div
            className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between"
            initial={{ y: -20, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ duration: 0.6 }}
          >
            <div>
              <h1 className="text-2xl font-bold bg-gradient-to-r from-stone-400 to-neutral-400 bg-clip-text text-transparent mb-3">
                Zeva Builds
              </h1>
              <p className="text-slate-300 text-sm">
                Choose from available Fortnite builds. Private builds require
                special access.
              </p>
            </div>
            <SegmentedControl
              aria-label="Build channel"
              value={channel}
              onChange={setChannel}
              options={[
                { value: "all", label: "All" },
                { value: "stable", label: "Stable" },
              ]}
            />
          </motion.div>

          <div className="flex flex-row gap-4">
            {visibleBuilds.map((build, index) => (
              <motion.div
                key={build.version}
                className={`relative cursor-pointer backdrop-blur-sm transition-all duration-300 overflow-hidden`}
                initial={{ y: 50, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                transition={{ delay: index * 0.15, duration: 0.6 }}
                onClick={() => setSelectedBuild(build)}
                whileHover={{ y: -2 }}
                whileTap={{ scale: 0.98 }}
              >
                <div className="absolute inset-0 bg-gradient-to-r from-transparent via-stone-500/5 to-transparent opacity-0 hover:opacity-100 transition-opacity duration-300" />

                <div className="">
                  <div className="flex items-start gap-6">
                    <div className="relative flex items-center justify-center mb-2">
                      <img
                        src={`${downloadBaseUrl}/${build.v}/Splash.bmp`}
                        className="w-45 h-56 rounded-lg bg-gradient-to-br from-stone-600 to-neutral-800 flex items-center justify-center text-white font-bold text-lg shadow-lg"
                      />
                      {selectedBuild?.version === build.version && (
                        <motion.div
                          className="absolute -inset-1 bg-gradient-to-r from-neutral-400 to-stone-400 rounded-xl opacity-75 blur-sm"
                          initial={{ scale: 0 }}
                          animate={{ scale: 1 }}
                          transition={{ duration: 0.3 }}
                        />
                      )}
                    </div>

                    {selectedBuild?.version === build.version && (
                      <motion.div
                        className="absolute left-0 top-0 bottom-0 w-1 bg-gradient-to-b from-stone-400 to-neutral-400 rounded-l-2xl"
                        initial={{ scaleY: 0 }}
                        animate={{ scaleY: 1 }}
                        transition={{ duration: 0.4 }}
                      />
                    )}
                  </div>
                  <div className="flex-1">
                    <h3 className="text-lg font-bold text-white">
                      {build.version}
                    </h3>
                    <div className="flex items-center gap-4 text-sm text-slate-400">
                      <div className="flex items-center gap-1">
                        <HardDrive size={16} /> {build.size}
                      </div>
                    </div>
                  </div>
                </div>
              </motion.div>
            ))}
          </div>
        </div>

        {selectedBuild && (
          <motion.div
            className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 z-50"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setSelectedBuild(null)}
          >
            <motion.div
              className="w-full max-w-md"
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              transition={{ type: "spring", duration: 0.3 }}
              onClick={(e) => e.stopPropagation()}
            >
              <DownloadStatus
                build={selectedBuild}
                onClose={() => setSelectedBuild(null)}
              />
            </motion.div>
          </motion.div>
        )}
      </div>
    </div>
  );
};
