import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';

interface StatisticsCardProps {
  label: string;
  value: string | number;
  icon: React.ElementType;
  trend?: number;
}

export const StatisticsCard: React.FC<StatisticsCardProps> = ({ label, value, icon: Icon, trend }) => {
  return (
    <motion.div
      initial={{ opacity: 0, y: 8, scale: 0.99 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{
        duration: 0.4,
        ease: [0.16, 1, 0.3, 1],
      }}
      className="relative overflow-hidden rounded-xl border border-white/5 bg-zinc-900/50 p-5 backdrop-blur-md"
    >
      <div className="flex items-center justify-between">
        <div className="flex flex-col gap-1">
          <span className="text-xs font-medium uppercase tracking-wider text-zinc-500">
            {label}
          </span>
          <AnimatePresence mode="wait">
            <motion.span
              key={value}
              initial={{ opacity: 0, y: 5 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -5 }}
              transition={{ duration: 0.2 }}
              className="text-2xl font-bold tabular-nums text-white"
            >
              {value}
            </motion.span>
          </AnimatePresence>
        </div>
        <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-zinc-800/50 text-zinc-400">
          <Icon size={20} />
        </div>
      </div>
      <div className="absolute inset-x-0 bottom-0 h-px bg-gradient-to-r from-transparent via-zinc-700/50 to-transparent" />
    </motion.div>
  );
};