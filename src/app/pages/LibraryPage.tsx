import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import ErrorManager from "../components/managers/ErrorManager";
import { Builds } from "./sections/library/Builds";
import { LibraryHeader } from "./sections/library/Header";
import BuildDetail from "./sections/library/BuildDetails";

export default function LibraryPage() {
  const [selectedBuild, setSelectedBuild] = useState<string | null>(null);

  const handleBuildSelect = (buildId: string) => {
    setSelectedBuild(buildId);
  };

  const handleBackToLibrary = () => {
    setSelectedBuild(null);
  };

  return (
    <ErrorManager>
      <div className="relative min-h-0 flex-1 overflow-hidden p-2 font-sans">
        <AnimatePresence mode="wait" initial={false}>
          {selectedBuild ? (
            <motion.div
              key="detail"
              className="w-full"
              initial={{
                opacity: 0,
                clipPath: "inset(100% 0 0 0)",
              }}
              animate={{
                opacity: 1,
                clipPath: "inset(0% 0 0 0)",
              }}
              exit={{
                opacity: 0,
                clipPath: "inset(0 0 100% 0)",
              }}
              transition={{
                duration: 0.52,
                ease: [0.16, 1, 0.28, 1],
              }}
            >
              <BuildDetail
                buildId={selectedBuild}
                onBack={handleBackToLibrary}
              />
            </motion.div>
          ) : (
            <motion.div
              key="library"
              className="space-y-4"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{
                opacity: 0,
                y: -6,
                transition: { duration: 0.24, ease: [0.4, 0, 1, 1] },
              }}
              transition={{
                duration: 0.38,
                ease: [0.22, 1, 0.36, 1],
              }}
            >
              <LibraryHeader />
              <Builds onBuildClick={handleBuildSelect} />
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </ErrorManager>
  );
}
