import { useEffect, useState, type ReactNode } from "react";
import { useSettingsStore } from "../store/settings";
import { motion, AnimatePresence } from "framer-motion";
import {
  BUILTIN_BACKGROUND,
  isRenderableBackground,
  resolveBackgroundSource,
} from "../lib/background";

interface BackgroundProps {
  children: ReactNode;
}

export default function Background({ children }: BackgroundProps) {
  const background = useSettingsStore((s) => s.background);
  const setBackground = useSettingsStore((s) => s.setBackground);
  const [activeSrc, setActiveSrc] = useState<string | null>(null);

  useEffect(() => {
    setActiveSrc(resolveBackgroundSource(background));
  }, [background]);

  const showImage = isRenderableBackground(background) && activeSrc;

  const handleImageError = () => {
    if (background !== BUILTIN_BACKGROUND) {
      setBackground(BUILTIN_BACKGROUND);
    }
  };

  return (
    <div className="w-[1280px] h-[720px] text-gray-300 overflow-hidden flex flex-col shadow-2xl relative bg-black">
      <AnimatePresence mode="popLayout">
        {showImage && (
          <motion.div
            key={activeSrc}
            initial={{ opacity: 0, scale: 1.05, filter: "blur(10px)" }}
            animate={{ opacity: 1, scale: 1, filter: "blur(0px)" }}
            exit={{ opacity: 0, scale: 1.02, filter: "blur(10px)" }}
            transition={{ duration: 1, ease: [0.22, 1, 0.36, 1] }}
            className="absolute inset-0 overflow-hidden"
          >
            <img
              src={activeSrc}
              alt=""
              aria-hidden
              onError={handleImageError}
              className="absolute inset-0 h-full w-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-b from-black/50 to-black/70" />
          </motion.div>
        )}
      </AnimatePresence>
      <div className="relative z-10 flex flex-col h-full">{children}</div>
    </div>
  );
}
