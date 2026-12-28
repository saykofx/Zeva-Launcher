import React, { useEffect, useState, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Settings, Play, X } from 'lucide-react';

interface LaunchModalProps {
  isOpen: boolean;
  onClose: () => void;
  buildImage: string;
}

export const LaunchModal: React.FC<LaunchModalProps> = ({ isOpen, onClose, buildImage }) => {
  const [activeTab, setActiveTab] = useState<'launch' | 'settings'>('launch');

  const optimizedImage = useMemo(() => (
    <img
      src={buildImage}
      alt="Build Preview"
      loading="eager"
      fetchPriority="high"
      decoding="sync"
      className="h-full w-full object-cover"
    />
  ), [buildImage]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 backdrop-blur-sm">
      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 10 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95, y: 10 }}
        className="relative h-[500px] w-full max-w-2xl overflow-hidden rounded-2xl border border-white/10 bg-zinc-950 shadow-2xl"
      >
        <div className="flex h-full">
          <div className="relative w-2/5 border-r border-white/5 bg-zinc-900">
            {optimizedImage}
            <div className="absolute inset-0 bg-gradient-to-t from-zinc-950 via-transparent to-transparent" />
          </div>

          <div className="flex flex-1 flex-col p-6">
            <div className="flex items-center justify-between mb-6">
              <div className="flex gap-4">
                <button
                  onClick={() => setActiveTab('launch')}
                  className={`text-sm font-semibold transition-colors ${activeTab === 'launch' ? 'text-white' : 'text-zinc-500 hover:text-zinc-300'}`}
                >
                  Launch
                </button>
                <button
                  onClick={() => setActiveTab('settings')}
                  className={`text-sm font-semibold transition-colors ${activeTab === 'settings' ? 'text-white' : 'text-zinc-500 hover:text-zinc-300'}`}
                >
                  Settings
                </button>
              </div>
              <button onClick={onClose} className="text-zinc-500 hover:text-white transition-colors">
                <X size={20} />
              </button>
            </div>

            <div className="flex-1">
              {activeTab === 'launch' ? (
                <div className="space-y-4">
                  <h2 className="text-xl font-bold text-white">Ready to Initialize</h2>
                  <p className="text-sm text-zinc-400 leading-relaxed">
                    Synchronizing with Zeva-Backend. Ensure your credentials are active before proceeding.
                  </p>
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center h-full text-center space-y-4">
                  <div className="p-3 rounded-full bg-zinc-900 text-zinc-500">
                    <Settings size={24} />
                  </div>
                  <p className="text-sm font-semibold tracking-tight text-zinc-400">
                    This feature will come in the future updates
                  </p>
                </div>
              )}
            </div>

            {activeTab === 'launch' && (
              <button className="flex w-full items-center justify-center gap-2 rounded-xl bg-white py-3 font-bold text-black transition-transform hover:scale-[1.02] active:scale-[0.98]">
                <Play size={18} fill="currentColor" />
                Launch Build
              </button>
            )}
          </div>
        </div>
      </motion.div>
    </div>
  );
};