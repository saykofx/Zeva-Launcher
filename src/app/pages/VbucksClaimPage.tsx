import { useCallback, useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";
import { Gift, Gem, Loader2, Sparkles } from "lucide-react";
import api from "../../lib/axios";
import { useUserStore } from "../../store/user";

function formatDuration(ms: number): string {
  if (ms <= 0) return "00:00:00";
  const total = Math.ceil(ms / 1000);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  return [h, m, s].map((v) => String(v).padStart(2, "0")).join(":");
}

export default function VbucksClaimPage() {
  const accessToken = useUserStore((s) => s.accessToken);
  const currentUser = useUserStore((s) => s.currentUser);
  const patchUser = useUserStore((s) => s.patchUser);

  const [loading, setLoading] = useState(true);
  const [claiming, setClaiming] = useState(false);
  const [error, setError] = useState<string>("");
  const [claimAmount, setClaimAmount] = useState(1000);
  const [cooldownMs, setCooldownMs] = useState(2 * 60 * 60 * 1000);
  const [remainingMs, setRemainingMs] = useState(0);
  const [currentVbucks, setCurrentVbucks] = useState(0);

  const canClaim = remainingMs <= 0;
  const progress = useMemo(() => {
    if (cooldownMs <= 0) return 100;
    const elapsed = Math.max(0, cooldownMs - remainingMs);
    return Math.max(0, Math.min(100, Math.round((elapsed / cooldownMs) * 100)));
  }, [cooldownMs, remainingMs]);

  const loadStatus = useCallback(async () => {
    if (!accessToken) return;
    setError("");
    const res = await api.vbucks.getStatus(accessToken);
    if (!res.ok || !res.data) {
      setError(res.error || "Failed to fetch claim status.");
      return;
    }
    setClaimAmount(res.data.claimAmount);
    setCooldownMs(res.data.cooldownMs);
    setRemainingMs(res.data.remainingMs);
    setCurrentVbucks(res.data.currentVbucks);
  }, [accessToken]);

  useEffect(() => {
    let active = true;
    const boot = async () => {
      setLoading(true);
      await loadStatus();
      if (active) setLoading(false);
    };
    boot();
    return () => {
      active = false;
    };
  }, [loadStatus]);

  useEffect(() => {
    const timer = setInterval(() => {
      setRemainingMs((prev) => Math.max(0, prev - 1000));
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const onClaim = async () => {
    if (!accessToken || claiming || !canClaim) return;
    setClaiming(true);
    setError("");
    const res = await api.vbucks.claim(accessToken);
    if (!res.ok || !res.data) {
      setError(res.error || "Claim failed.");
      setClaiming(false);
      await loadStatus();
      return;
    }
    setCurrentVbucks(res.data.currentVbucks);
    setRemainingMs(res.data.remainingMs);
    patchUser({
      profile: {
        common_core: {
          vbucks: res.data.currentVbucks,
        },
      },
    });
    setClaiming(false);
  };

  return (
    <div className="flex min-h-[calc(100vh-10rem)] w-full items-center justify-center py-6">
      <div className="mx-auto w-full max-w-4xl">
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
        className="rounded-2xl border border-white/[0.08] bg-black/35 p-6 backdrop-blur-xl"
      >
        <div className="mb-6 flex items-center gap-3">
          <div className="rounded-lg bg-violet-500/15 p-2">
            <Gift className="h-5 w-5 text-violet-300" />
          </div>
          <div>
            <h2 className="text-2xl font-semibold text-white">V-Bucks Rewards</h2>
            <p className="text-sm text-white/55">
              Claim {claimAmount.toLocaleString()} V-Bucks every 2 hours.
            </p>
          </div>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          <div className="rounded-xl border border-white/[0.08] bg-black/35 p-5">
            <div className="text-xs uppercase tracking-[0.18em] text-white/45">Balance</div>
            <div className="mt-3 flex items-end gap-2">
              <Gem className="mb-1 h-5 w-5 text-violet-300" />
              <span className="text-3xl font-semibold text-white">
                {currentVbucks.toLocaleString()}
              </span>
            </div>
            <div className="mt-1 text-xs text-white/45">
              {currentUser?.discord?.username || "User"}
            </div>
          </div>

          <div className="rounded-xl border border-white/[0.08] bg-black/35 p-5">
            <div className="flex items-center justify-between text-xs uppercase tracking-[0.18em] text-white/45">
              <span>Cooldown</span>
              <span>{progress}%</span>
            </div>
            <div className="mt-3 h-2 overflow-hidden rounded-full bg-white/10">
              <motion.div
                className="h-full bg-violet-400"
                animate={{ width: `${progress}%` }}
                transition={{ duration: 0.35 }}
              />
            </div>
            <div className="mt-3 text-sm text-white/75">
              {canClaim ? "Ready to claim now" : `Next claim in ${formatDuration(remainingMs)}`}
            </div>
          </div>
        </div>

        <div className="mt-6 flex items-center gap-3">
          <motion.button
            whileHover={{ scale: canClaim && !claiming ? 1.01 : 1 }}
            whileTap={{ scale: canClaim && !claiming ? 0.99 : 1 }}
            onClick={onClaim}
            disabled={!canClaim || claiming || loading}
            className="inline-flex min-w-[180px] items-center justify-center gap-2 rounded-lg bg-white px-5 py-2.5 text-sm font-semibold text-black transition disabled:cursor-not-allowed disabled:opacity-45"
          >
            {claiming ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Claiming...
              </>
            ) : (
              <>
                <Sparkles className="h-4 w-4" />
                Claim {claimAmount.toLocaleString()}
              </>
            )}
          </motion.button>

          {loading && (
            <span className="inline-flex items-center gap-2 text-sm text-white/55">
              <Loader2 className="h-4 w-4 animate-spin" />
              Loading status...
            </span>
          )}
        </div>

        {error && (
          <div className="mt-4 rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-2 text-sm text-red-200">
            {error}
          </div>
        )}
      </motion.div>
      </div>
    </div>
  );
}
