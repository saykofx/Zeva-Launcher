import React, { useEffect, useState, useCallback, useRef } from 'react';
import { StatisticsCard } from './StatisticsCard';
import { Activity, Shield, Cpu, Loader2 } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { check } from '@tauri-apps/plugin-updater';
import { relaunch } from '@tauri-apps/plugin-process';
import { useUpdateStore } from '../../../store/updater';

export const Home: React.FC = () => {
  const updateCheckLock = useRef(false);
  const { status, setStatus, setUpdateInfo } = useUpdateStore();

  const [stats, setStats] = useState({
    uptime: '0h 0m',
    securityLevel: 'Maximum',
    cpuUsage: '0%',
  });

  const executeUpdateCheck = useCallback(async () => {
    if (updateCheckLock.current) return;
    updateCheckLock.current = true;
    try {
      const updateInstance = await check();
      if (updateInstance) {
        setUpdateInfo(updateInstance);
        setStatus('downloading');
        await updateInstance.downloadAndInstall();
        setStatus('patching');
        await relaunch();
      }
    } catch (error) {
      console.error(error);
      setStatus('idle');
    } finally {
      updateCheckLock.current = false;
    }
  }, [setStatus, setUpdateInfo]);

  const refreshData = useCallback(() => {
    const newData = {
      uptime: '12h 43m',
      securityLevel: 'Protected',
      cpuUsage: '14.2%',
    };

    setStats(prev => {
      if (prev.uptime === newData.uptime && 
          prev.cpuUsage === newData.cpuUsage && 
          prev.securityLevel === newData.securityLevel) {
        return prev;
      }
      return newData;
    });
  }, []);

  useEffect(() => {
    refreshData();
    executeUpdateCheck();

    const interval = setInterval(refreshData, 30000);
    return () => clearInterval(interval);
  }, [refreshData, executeUpdateCheck]);

  const containerVariants = {
    hidden: { opacity: 0 },
    visible: {
      opacity: 1,
      transition: {
        staggerChildren: 0.1,
        delayChildren: 0.1,
      },
    },
  };

  const itemVariants = {
    hidden: { opacity: 0, y: 12, filter: 'blur(8px)' },
    visible: {
      opacity: 1,
      y: 0,
      filter: 'blur(0px)',
      transition: {
        duration: 1.2,
        ease: [0.16, 1, 0.3, 1], // Immaculate ease-out-expo
      },
    },
  };

  return (
    <motion.div
      variants={containerVariants}
      initial="hidden"
      animate="visible"
      className="relative flex min-h-full flex-col gap-10 overflow-hidden bg-white/[0.01] p-12 backdrop-blur-3xl"
    >
      <AnimatePresence>
        {status !== 'idle' && (
          <motion.div
            initial={{ opacity: 0, y: -10, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -10, scale: 0.98 }}
            transition={{ duration: 0.5, ease: [0.23, 1, 0.32, 1] }}
            className="absolute right-12 top-12 flex items-center gap-4 rounded-full border border-white/10 bg-white/[0.04] px-5 py-2.5 backdrop-blur-2xl shadow-[0_8px_32px_rgba(0,0,0,0.1)]"
          >
            <div className="relative">
              <Loader2 size={14} className="animate-spin text-zinc-300" />
              <div className="absolute inset-0 animate-pulse bg-white/20 blur-sm rounded-full" />
            </div>
            <span className="text-[10px] font-bold uppercase tracking-[0.15em] text-white/90">
              {status === 'downloading' ? 'Fetching Update' : 'Patching Environment'}
            </span>
          </motion.div>
        )}
      </AnimatePresence>

      <motion.header variants={itemVariants}>
        <h1 className="text-4xl font-semibold tracking-tight text-white">Overview</h1>
        <p className="mt-2 text-sm text-zinc-400/80">System status and node integrity metrics.</p>
      </motion.header>

      <motion.div variants={itemVariants} className="grid grid-cols-1 gap-5 md:grid-cols-3">
        <StatisticsCard label="System Uptime" value={stats.uptime} icon={Activity} />
        <StatisticsCard label="Security Node" value={stats.securityLevel} icon={Shield} />
        <StatisticsCard label="Process Load" value={stats.cpuUsage} icon={Cpu} />
      </motion.div>
    </motion.div>
  );
};