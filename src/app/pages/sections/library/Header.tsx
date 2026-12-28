import type React from "react";
import { motion } from "framer-motion";

export const LibraryHeader: React.FC = () => {
  return (
    <motion.header
      className="relative mb-2 overflow-hidden rounded-2xl border border-white/[0.06] bg-gradient-to-br from-white/[0.04] to-transparent px-6 py-5"
      initial={{ opacity: 0, y: -10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4 }}
    >
      <div className="pointer-events-none absolute -right-10 -top-16 h-40 w-40 rounded-full bg-white/[0.04] blur-3xl" />
      <div className="relative z-10">
        <h1 className="bg-gradient-to-b from-white to-white/50 bg-clip-text text-4xl font-bold tracking-tight text-transparent">
          Library
        </h1>
        <p className="mt-1 text-sm text-stone-400">
          Manage and launch your imported Zeva builds.
        </p>
      </div>
    </motion.header>
  );
};
