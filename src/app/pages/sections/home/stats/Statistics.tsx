import { motion } from "framer-motion";
import { Sword, Trophy, Target, Users } from "lucide-react";
import { useUserStore } from "../../../../../store/user";

export default function Statistics() {
  const currentUser = useUserStore((state) => state.currentUser);

  const stats = currentUser?.profile?.stats || {
    kd: "0.00",
    wins: "0",
    eliminations: "0",
    matchesPlayed: "0"
  };

  return (
    <div className="w-full max-w-[24rem] shrink-0">

      <motion.div
        className="bg-black/40 backdrop-blur-xl rounded-lg h-[200px] border border-white/10 overflow-hidden relative select-none group"
        initial={{ opacity: 0, y: 20, scale: 0.95 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.5 }}
        whileHover={{ borderColor: "rgba(156, 163, 175, 0.3)" }}
      >
        <div className="absolute inset-0 bg-gradient-to-br from-white/[0.02] via-transparent to-black/20 pointer-events-none" />
        <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/5 to-transparent animate-shimmer" />

        <div className="h-full relative z-10 grid grid-cols-2 grid-rows-2">
          <div className="border-r border-b border-white/5 flex flex-col items-center justify-center gap-0.5">
            <Sword className="w-[18px] h-[18px] text-zinc-400 mb-1" strokeWidth={1.5} />
            <span className="text-white font-bold text-base leading-tight">{stats.kd || "0.00"}</span>
            <span className="text-[12px] text-zinc-500 font-medium">K/D</span>
          </div>

          <div className="border-b border-white/5 flex flex-col items-center justify-center gap-0.5">
            <Trophy className="w-[18px] h-[18px] text-zinc-400 mb-1" strokeWidth={1.5} />
            <span className="text-white font-bold text-base leading-tight">{stats.wins || "0"}</span>
            <span className="text-[12px] text-zinc-500 font-medium">Wins</span>
          </div>

          <div className="border-r border-white/5 flex flex-col items-center justify-center gap-0.5">
            <Target className="w-[18px] h-[18px] text-zinc-400 mb-1" strokeWidth={1.5} />
            <span className="text-white font-bold text-base leading-tight">{stats.eliminations || "0"}</span>
            <span className="text-[12px] text-zinc-500 font-medium">Elims</span>
          </div>

          <div className="flex flex-col items-center justify-center gap-0.5">
            <Users className="w-[18px] h-[18px] text-zinc-400 mb-1" strokeWidth={1.5} />
            <span className="text-white font-bold text-base leading-tight">{stats.matchesPlayed || "0"}</span>
            <span className="text-[12px] text-zinc-500 font-medium">Matches</span>
          </div>
        </div>
      </motion.div>

      <style>{`
        @keyframes shimmer {
          0% { transform: translateX(-100%); }
          100% { transform: translateX(100%); }
        }
        .animate-shimmer {
          animation: shimmer 2s infinite;
        }
      `}</style>
    </div>
  );
}
