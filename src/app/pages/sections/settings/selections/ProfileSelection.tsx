"use client";
import { Check, Crown, Loader2, X, AlertCircle } from "lucide-react";
import type { User as UserData } from "../../../../types/user";
import { useState, useEffect, useMemo } from "react";
import { AnimatePresence, motion } from "framer-motion";
import api from "../../../../../lib/axios";
import { useUserStore } from "../../../../../store/user";
import { Filter } from "bad-words";

function decodeJwtPayload(token: string): Record<string, unknown> | null {
  try {
    const raw = token.startsWith("eg1~") ? token.slice(4) : token;
    const parts = raw.split(".");
    if (parts.length < 2) return null;
    const b64 = parts[1].replace(/-/g, "+").replace(/_/g, "/");
    const json = atob(b64);
    return JSON.parse(json) as Record<string, unknown>;
  } catch {
    return null;
  }
}
interface ProfileSectionProps {
  user: UserData;
}

export function ProfileSection({ user }: ProfileSectionProps) {
  const [showEditModal, setShowEditModal] = useState(false);
  const [displayName, setDisplayName] = useState(user.discord.username);
  const accessToken = useUserStore((s) => s.accessToken);
  const patchUser = useUserStore((s) => s.patchUser);
  const [saveState, setSaveState] = useState<
    "idle" | "saving" | "success" | "error"
  >("idle");
  const [errorMessage, setErrorMessage] = useState("");
  const [timeRemaining, setTimeRemaining] = useState<string | null>(null);
  const [isEligible, setIsEligible] = useState(true);

  const normalizedRoles = useMemo(() => {
    const fromUser = Array.isArray(user?.roles?.list)
      ? user.roles.list.map((role) => String(role).toLowerCase())
      : [];
    
    // Fetch completely from users login (JWT)
    if (accessToken) {
      const decoded = decodeJwtPayload(accessToken);
      if (decoded && decoded.roles) {
        try {
          const jwtRoles = typeof decoded.roles === "string" 
            ? JSON.parse(decoded.roles) 
            : decoded.roles;
          
          if (Array.isArray(jwtRoles)) {
            return jwtRoles.map(r => String(r).toLowerCase());
          }
        } catch {}
      }
    }

    return fromUser;
  }, [user, accessToken]);

  const roleIds = useMemo(() => ({
    ultimate: "1464567560459653213",
    crystal: "1464567562372382760",
    starterPack: "1464567567308820572",
  } as const), []);

  useEffect(() => {
    const calculateTime = () => {
      // 0) Roles list check
      const roles = normalizedRoles;
      
      // 1) Determine CD Tier
      let cooldownDays = 7;
      if (roles.includes(roleIds.crystal) || roles.includes(roleIds.ultimate)) {
        cooldownDays = 0;
      } else if (roles.includes(roleIds.starterPack) || user.discord.username.toLowerCase().includes("starterpack")) {
        cooldownDays = 3;
      }

      // 2) Get last change date (prioritize JWT for "from login" sync)
      let lastChangeStr = user.lastDisplayNameChange;
      if (accessToken) {
        const decoded = decodeJwtPayload(accessToken);
        if (decoded && decoded.lastDisplayNameChange) {
          lastChangeStr = decoded.lastDisplayNameChange as string;
        }
      }

      if (cooldownDays === 0 || !lastChangeStr) {
        setIsEligible(true);
        setTimeRemaining(null);
        return;
      }

      const lastChange = new Date(lastChangeStr).getTime();
      const now = Date.now();
      const ZevaAvailable = lastChange + (cooldownDays * 24 * 60 * 60 * 1000);

      if (now >= ZevaAvailable) {
        setIsEligible(true);
        setTimeRemaining(null);
      } else {
        setIsEligible(false);
        const diffMs = ZevaAvailable - now;
        const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
        const diffHours = Math.floor((diffMs % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
        setTimeRemaining(`${diffDays}d ${diffHours}h`);
      }
    };

    calculateTime();
    const interval = setInterval(calculateTime, 60000); // Update every minute
    return () => clearInterval(interval);
  }, [user.lastDisplayNameChange, normalizedRoles, roleIds, user.discord.username]);

  const handleSave = async () => {
    setSaveState("saving");
    setErrorMessage("");

    try {
      if (!displayName || displayName.trim().length === 0) {
        throw new Error("Display name cannot be empty.");
      }
      if (displayName.length > 10) {
        throw new Error("Display name must be 1-10 characters.");
      }

      const filter = new Filter();
      if (filter.isProfane(displayName)) {
        throw new Error("Display name contains inappropriate words.");
      }

      if (!accessToken) throw new Error("Missing authentication token.");

      const payload = decodeJwtPayload(accessToken);
      const accountId = (payload?.sub as string) || (payload?.accountId as string) || user?.id || null;
      const secret = (payload?.secret as string) || (payload?.hellowelcometocrystalfortnite as string) || null;

      if (!accountId || !secret) {
        throw new Error("Invalid session identity.");
      }

      const authHeader = accessToken.startsWith("Bearer ") ? accessToken : `Bearer ${accessToken}`;

      const res = await api.post("/user/displayname", {
        accountId,
        secret,
        newName: displayName,
      }, {
        headers: { Authorization: authHeader }
      });

      if (!(res.data as any)?.ok) {
        throw new Error((res.data as any)?.error || "Failed to save display name");
      }

      patchUser({
        discord: { username: displayName }
      });

      setSaveState("success");

      setTimeout(() => {
        setSaveState("idle");
        setShowEditModal(false);
      }, 1200);
    } catch (error: any) {
      setSaveState("error");
      setErrorMessage(
        error?.response?.data?.error || error.message || "An unexpected error occurred"
      );
      console.error("Save failed:", error);

      setTimeout(() => {
        setSaveState("idle");
      }, 4000);
    }
  };

  const hasUltimateRole = normalizedRoles.some((role) =>
    [
      "donator",
      "Zeva-donator",
      "ultimate",
      "full-locker",
      roleIds.ultimate,
      roleIds.crystal,
      roleIds.starterPack,
    ].includes(role)
  );
  const isDonator = user?.discord?.isDonator === true || hasUltimateRole;
  const roleBadgeLabel = normalizedRoles.includes(roleIds.ultimate)
    ? "Ultimate"
    : normalizedRoles.includes(roleIds.crystal)
      ? "Crystal"
      : normalizedRoles.includes(roleIds.starterPack)
        ? "Starter Pack"
        : user?.discord?.isDonator
          ? "Donator"
          : "Member";
  const roleBadgeClass =
    roleBadgeLabel === "Ultimate"
      ? "bg-gradient-to-r from-[#6d5efc] to-[#67b7ff]"
      : roleBadgeLabel === "Crystal"
        ? "bg-gradient-to-r from-[#7b2ff7] to-[#c700ff]"
        : roleBadgeLabel === "Starter Pack"
          ? "bg-gradient-to-r from-[#ff9966] to-[#b8e1dc]"
          : "bg-white/[0.08]";

  return (
    <div className="bg-black/30 backdrop-blur-md border border-white/[0.08] rounded-2xl overflow-hidden">
      <div className="p-8 border-b border-white/[0.05]">
        <h2 className="text-xl font-bold tracking-tight text-white">
          Profile Information
        </h2>
        <p className="text-stone-400 text-sm mt-1.5">
          Your account details and membership status
        </p>
      </div>
        <div className="flex items-center gap-6 p-8">
          <div className="h-24 w-24 rounded-2xl overflow-hidden bg-black/40 border border-white/10 flex items-center justify-center p-1">
            <img
              src={
                user.discord.avatarUrl ||
                "/placeholder.svg?height=80&width=80&text=AJ" ||
                "/placeholder.svg"
              }
              alt={user.discord.username}
              className="w-full h-full object-cover rounded-xl"
            />
          </div>
          <div className="space-y-2.5 flex-1">
            <div className="flex items-center gap-3">
              <h3 className="text-2xl font-bold text-white tracking-tight">
                {user.discord.username}
              </h3>
              <div
                className={`px-3 py-1 rounded-lg text-[10px] font-bold uppercase tracking-wider shadow-lg ${roleBadgeClass}`}
              >
                {roleBadgeLabel}
              </div>
              
              <div className={`px-3 py-1 rounded-lg text-[10px] font-bold uppercase tracking-wider border ${
                isEligible 
                  ? "bg-green-500/10 border-green-500/20 text-green-400" 
                  : "bg-red-500/10 border-red-500/20 text-red-400"
              }`}>
                {isEligible ? "ELIGIBLE" : `COOLDOWN: ${timeRemaining}`}
              </div>
            </div>
            <p className="text-stone-400 text-xs font-mono opacity-60">
              ID: {user.id}
            </p>
          </div>
          <button
            onClick={() => setShowEditModal(true)}
            disabled={!isEligible}
            className={`px-6 py-2.5 rounded-xl font-bold text-sm transition-all shadow-lg active:scale-95 ${
              isEligible
                ? "bg-white/[0.06] hover:bg-white/[0.12] text-white border border-white/10"
                : "bg-white/[0.02] text-white/20 cursor-not-allowed border border-white/5"
            }`}
          >
            Edit Profile
          </button>
        </div>

      <AnimatePresence>
        {showEditModal && (
          <div className="fixed inset-0 bg-black/80 flex items-center justify-center z-50 p-4">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              transition={{ duration: 0.2, ease: "easeOut" }}
              className="bg-black/60 backdrop-blur-2xl border border-white/20 rounded-lg w-full max-w-md shadow-2xl overflow-hidden"
            >
              <div className="flex items-center justify-between p-6 border-b border-[#1a1a1a]">
                <div>
                  <h3 className="text-lg font-semibold text-gray-100">
                    Edit Profile
                  </h3>
                  <p className="text-sm text-gray-400 mt-0.5">
                    Update your display information
                  </p>
                </div>
                <button
                  onClick={() => setShowEditModal(false)}
                  className="p-2 text-gray-400 hover:text-gray-200 hover:bg-[#1a1a1a] rounded-md transition-colors cursor-pointer"
                  disabled={saveState === "saving"}
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="p-6 space-y-6">
                <div className="space-y-3">
                  <label className="block text-sm font-medium text-gray-300">
                    Display Name
                  </label>
                  <div className="relative">
                    <input
                      type="text"
                      maxLength={10}
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      disabled={saveState === "saving"}
                      className="w-full px-4 py-3 bg-black/40 border border-white/10 rounded-lg text-gray-100 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition-all placeholder-gray-500"
                      placeholder="Enter your display name (Max 10 chars)..."
                    />
                  </div>
                </div>

                {saveState === "error" && (
                  <motion.div
                    initial={{ opacity: 0, y: -10 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="p-3 bg-red-900/20 border border-red-800/30 rounded-lg flex items-start gap-2"
                  >
                    <AlertCircle className="h-4 w-4 text-red-400 flex-shrink-0 mt-0.5" />
                    <div>
                      <p className="text-sm text-red-300 font-medium">
                        Failed to save changes
                      </p>
                      <p className="text-xs text-red-400 mt-0.5">
                        {errorMessage}
                      </p>
                    </div>
                  </motion.div>
                )}

                {isDonator && (
                  <div className="rounded-lg border border-white/15 bg-black/50 p-4">
                    <div className="flex items-center gap-3">
                      <div className={`p-2 rounded-lg ${roleBadgeClass}`}>
                        <Crown className="h-4 w-4 text-white" />
                      </div>
                      <div>
                        <div className="text-sm font-medium text-gray-100">
                          {roleBadgeLabel}
                        </div>
                        <div className="text-xs text-gray-300">
                          Premium member perks are active.
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              <div className="flex items-center justify-end gap-3 p-6 border-t border-white/10 bg-black/40">
                <button
                  onClick={() => setShowEditModal(false)}
                  className="px-4 py-2 text-gray-400 hover:text-gray-200 transition-colors cursor-pointer"
                  disabled={saveState === "saving"}
                >
                  Cancel
                </button>
                <button
                  onClick={handleSave}
                  disabled={saveState === "saving"}
                  className={`px-6 py-2 rounded-lg transition-all duration-300 flex items-center gap-2 cursor-pointer min-w-[100px] justify-center ${
                    saveState === "success"
                      ? "bg-green-600 text-white"
                      : saveState === "error"
                      ? "bg-red-600 hover:bg-red-700 text-white"
                      : "bg-indigo-600 hover:bg-indigo-700 text-white"
                  }`}
                >
                  <AnimatePresence mode="wait">
                    {saveState === "idle" && (
                      <motion.div
                        key="idle"
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        className="flex items-center gap-2"
                      >
                        <Check className="h-4 w-4" />
                        Save
                      </motion.div>
                    )}
                    {saveState === "saving" && (
                      <motion.div
                        key="saving"
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        className="flex items-center gap-2"
                      >
                        <Loader2 className="h-4 w-4 animate-spin" />
                        Saving
                      </motion.div>
                    )}
                    {saveState === "success" && (
                      <motion.div
                        key="success"
                        initial={{ scale: 0 }}
                        animate={{ scale: 1 }}
                        exit={{ scale: 0 }}
                        transition={{
                          type: "spring",
                          stiffness: 500,
                          damping: 25,
                        }}
                        className="flex items-center gap-2"
                      >
                        <Check className="h-4 w-4" />
                        Saved!
                      </motion.div>
                    )}
                    {saveState === "error" && (
                      <motion.div
                        key="error"
                        initial={{ scale: 0 }}
                        animate={{ scale: 1 }}
                        exit={{ scale: 0 }}
                        transition={{
                          type: "spring",
                          stiffness: 400,
                          damping: 20,
                        }}
                        className="flex items-center gap-2"
                      >
                        <AlertCircle className="h-4 w-4" />
                        Try Again
                      </motion.div>
                    )}
                  </AnimatePresence>
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
