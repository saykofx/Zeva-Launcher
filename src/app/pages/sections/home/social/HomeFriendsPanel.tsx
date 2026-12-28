import { useCallback, useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { Search, Users } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import api from "../../../../../lib/axios";
import { useUserStore } from "../../../../../store/user";
import { useStatsStore } from "../../../../../store/stats";

type FriendEntry = {
  accountId: string;
  displayName: string;
  avatarUrl: string | null;
  online: boolean;
};

type SocialFriendsResponse = {
  ok: boolean;
  friends: FriendEntry[];
  error?: string;
};

const POLL_INTERVAL_MS = 20000;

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

function initialsFromName(name: string): string {
  const trimmed = name.trim();
  if (!trimmed) return "?";
  const parts = trimmed.split(/\s+/).slice(0, 2);
  return parts.map((part) => part[0]?.toUpperCase() || "").join("") || "?";
}

export default function HomeFriendsPanel() {
  const user = useUserStore((s) => s.currentUser);
  const accessToken = useUserStore((s) => s.accessToken);
  const [friends, setFriends] = useState<FriendEntry[]>([]);
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const playerCount = useStatsStore((s) => s.playerCount);
  const fetchGlobalStats = useStatsStore((s) => s.fetchPlayerCount);
  const [selectedFriend, setSelectedFriend] = useState<FriendEntry | null>(null);
  const [nicknames, setNicknames] = useState<Record<string, string>>({});
  const [blockedIds, setBlockedIds] = useState<string[]>([]);

  useEffect(() => {
    const saved = localStorage.getItem("Zeva_friend_nicknames");
    if (saved) {
      try {
        setNicknames(JSON.parse(saved));
      } catch (e) {
        console.error("Failed to load nicknames", e);
      }
    }
  }, []);

  const saveNickname = (accountId: string, nickname: string) => {
    const fresh = { ...nicknames, [accountId]: nickname };
    setNicknames(fresh);
    localStorage.setItem("Zeva_friend_nicknames", JSON.stringify(fresh));
  };

  const socialIdentity = useMemo(() => {
    const userAccountId = user?.id || null;
    const userSecret =
      (user as any)?.hellowelcometoZevafortnite ||
      (user as any)?.hellowelcometocrystalfortnite ||
      null;
    if (userAccountId && userSecret) {
      return { accountId: userAccountId, secret: userSecret };
    }

    if (!accessToken) return { accountId: null, secret: null };
    const payload = decodeJwtPayload(accessToken);
    const accountId =
      (payload?.sub as string) ||
      (payload?.accountId as string) ||
      userAccountId ||
      null;
    const secret =
      (payload?.secret as string) ||
      (payload?.hellowelcometoZevafortnite as string) ||
      (payload?.hellowelcometocrystalfortnite as string) ||
      userSecret ||
      null;
    return { accountId, secret };
  }, [user, accessToken]);

  const fetchFriends = useCallback(async () => {
    if (!socialIdentity.accountId || !socialIdentity.secret) {
      setFriends([]);
      setLoading(false);
      setError("Missing social identity");
      return;
    }

    try {
      if (!accessToken) {
        setFriends([]);
        setLoading(false);
        setError("Missing access token");
        return;
      }

      const authHeader = accessToken.startsWith("Bearer ") ? accessToken : `Bearer ${accessToken}`;
      const rawToken = accessToken.replace("Bearer ", "");

      const result = await api.post<SocialFriendsResponse>("/social/friends", {
        accountId: socialIdentity.accountId,
        secret: socialIdentity.secret,
        Zeva: socialIdentity.secret,
        token: rawToken,
      }, {
        headers: {
          Authorization: authHeader,
        },
      });

      if (!result.ok || !result.data?.ok) {
        setError(result.error || result.data?.error || "Failed to load friends");
        setFriends([]);
      } else {
        setError(null);
        setFriends(Array.isArray(result.data.friends) ? result.data.friends : []);
      }
    } catch {
      setError("Failed to load friends");
      setFriends([]);
    } finally {
      setLoading(false);
    }
  }, [socialIdentity.accountId, socialIdentity.secret]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);

    const run = async () => {
      if (!active) return;
      await fetchFriends();
    };

    run();
    const poll = setInterval(run, POLL_INTERVAL_MS);

    return () => {
      active = false;
      clearInterval(poll);
    };
  }, [fetchFriends]);

  useEffect(() => {
    fetchGlobalStats();
    const interval = setInterval(fetchGlobalStats, 15000);
    return () => clearInterval(interval);
  }, [fetchGlobalStats]);


  const renderFriend = (friend: FriendEntry) => {
    const nickname = nicknames[friend.accountId];
    return (
      <div
        key={friend.accountId}
        onClick={() => setSelectedFriend(friend)}
        className="flex items-center gap-3 p-2 hover:bg-white/[0.05] rounded-xl transition-all cursor-pointer group active:scale-[0.98]"
      >
        <div className="relative h-10 w-10 shrink-0">
          {friend.avatarUrl ? (
            <img
              src={friend.avatarUrl}
              alt={friend.displayName}
              className="h-full w-full object-contain"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center rounded-full bg-zinc-800 text-xs font-medium text-zinc-400">
              {initialsFromName(friend.displayName)}
            </div>
          )}

          <div
            className={`absolute bottom-0 right-0 h-3 w-3 rounded-full border-2 border-[#121212] ${friend.online ? "bg-green-500" : "bg-zinc-600"
              }`}
          />
        </div>

        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold text-zinc-100 group-hover:text-white transition-colors">
            {nickname || friend.displayName}
          </p>
          {nickname && (
            <p className="truncate text-[10px] text-zinc-500 font-medium">
              @{friend.displayName}
            </p>
          )}
          {!nickname && (
            <p className="text-xs text-zinc-500">
              {friend.online ? "Online" : "Offline"}
            </p>
          )}
        </div>
      </div>
    );
  };

  const filteredFriends = friends.filter(f => !blockedIds.includes(f.accountId));
  const online = filteredFriends.filter((f) => f.online && f.displayName.toLowerCase().includes(query.toLowerCase()));
  const offline = filteredFriends.filter((f) => !f.online && f.displayName.toLowerCase().includes(query.toLowerCase()));
  const blocked = friends.filter((f) => blockedIds.includes(f.accountId));

  return (
    <aside className="hidden h-full w-[min(16rem,20vw)] min-w-[14rem] max-w-[16rem] shrink-0 flex-col rounded-2xl border border-white/10 bg-black/20 p-3 backdrop-blur-xl xl:flex relative z-50">
      <h2 className="mb-4 text-3xl font-semibold tracking-tight text-zinc-100">Social</h2>

      <div className="mb-6 overflow-hidden rounded-2xl border border-white/10 bg-gradient-to-br from-white/[0.03] to-transparent p-4 shadow-2xl backdrop-blur-2xl transition-all duration-300 hover:border-white/20">
        <div className="flex flex-col">
          <span className="text-[10px] font-black uppercase tracking-[0.25em] text-white/30">
            Players Online
          </span>
          <span className="mt-1 text-2xl font-bold tracking-tight text-white/90">
            {playerCount.toLocaleString()}
          </span>
        </div>
      </div>

      <div className="mb-4 flex items-center gap-2 rounded-full border border-white/15 bg-black/25 px-3 py-2 transition-all focus-within:border-white/30">
        <Search className="h-4 w-4 text-zinc-400" />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search friends..."
          className="w-full bg-transparent text-sm text-zinc-200 outline-none placeholder:text-zinc-500"
        />
      </div>

      {loading ? (
        <div className="flex flex-1 items-center justify-center text-sm text-zinc-400">
          Loading friends...
        </div>
      ) : error ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-3 text-center">
          <p className="text-sm text-red-300">{error}</p>
          <button
            onClick={() => {
              setLoading(true);
              fetchFriends();
            }}
            className="rounded-lg border border-white/15 bg-black/30 px-3 py-1.5 text-xs text-zinc-200 transition-colors hover:bg-black/45"
          >
            Retry
          </button>
        </div>
      ) : (
        <div className="flex-1 space-y-4 overflow-y-auto pr-2 custom-scrollbar">
          <style>{`
            .custom-scrollbar::-webkit-scrollbar {
              width: 4px;
            }
            .custom-scrollbar::-webkit-scrollbar-track {
              background: rgba(255, 255, 255, 0.02);
              border-radius: 10px;
            }
            .custom-scrollbar::-webkit-scrollbar-thumb {
              background: rgba(255, 255, 255, 0.1);
              border-radius: 10px;
              transition: all 0.2s ease;
            }
            .custom-scrollbar::-webkit-scrollbar-thumb:hover {
              background: rgba(168, 85, 247, 0.4);
            }
          `}</style>

          <section className="space-y-2">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-semibold text-zinc-100">Online</h3>
              <span className="flex items-center gap-1 text-sm text-zinc-400">
                <Users className="h-4 w-4" />
                {online.length}
              </span>
            </div>
            <div className="space-y-1">
              {online.length > 0 ? (
                online.map(renderFriend)
              ) : (
                <p className="text-xs text-zinc-500 p-2">No online friends</p>
              )}
            </div>
          </section>

          <section className="space-y-2">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-semibold text-zinc-100">Offline</h3>
              <span className="flex items-center gap-1 text-sm text-zinc-400">
                <Users className="h-4 w-4" />
                {offline.length}
              </span>
            </div>
            <div className="space-y-1">
              {offline.length > 0 ? (
                offline.map(renderFriend)
              ) : (
                <p className="text-xs text-zinc-500 p-2">No offline friends</p>
              )}
            </div>
          </section>

          {blocked.length > 0 && (
            <section className="space-y-2">
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-semibold text-zinc-100 italic opacity-60">Blocked</h3>
                <span className="text-xs text-zinc-500">{blocked.length}</span>
              </div>
              <div className="space-y-1">
                {blocked.map(f => (
                  <div key={f.accountId} className="flex items-center justify-between p-2 rounded-lg bg-red-900/10 border border-red-900/20 group">
                    <span className="text-xs text-red-200/50 truncate max-w-[100px]">{f.displayName}</span>
                    <button
                      onClick={() => setBlockedIds(blockedIds.filter(id => id !== f.accountId))}
                      className="text-[10px] text-red-400 opacity-0 group-hover:opacity-100 hover:text-red-300 transition-all font-bold"
                    >
                      UNBLOCK
                    </button>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      )}

      {/* Profile Modal */}
      <AnimatePresence>
        {selectedFriend && (
          <FriendProfileModal
            friend={selectedFriend}
            nickname={nicknames[selectedFriend.accountId]}
            onClose={() => setSelectedFriend(null)}
            onSaveNickname={(nick) => saveNickname(selectedFriend.accountId, nick)}
            onBlock={() => {
              setBlockedIds([...blockedIds, selectedFriend.accountId]);
              setSelectedFriend(null);
            }}
            onRemove={() => {
              setFriends(friends.filter(f => f.accountId !== selectedFriend.accountId));
              setSelectedFriend(null);
            }}
          />
        )}
      </AnimatePresence>
    </aside>
  );
}

function FriendProfileModal({
  friend,
  nickname,
  onClose,
  onSaveNickname,
  onBlock,
  onRemove
}: {
  friend: FriendEntry;
  nickname?: string;
  onClose: () => void;
  onSaveNickname: (n: string) => void;
  onBlock: () => void;
  onRemove: () => void;
}) {
  const [editingNick, setEditingNick] = useState(false);
  const [nickInput, setNickInput] = useState(nickname || "");

  return createPortal(
    <div className="fixed inset-0 flex items-start justify-end pointer-events-none pt-24" style={{ zIndex: 40 }}>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="absolute inset-0 bg-black/85 backdrop-blur-[4px] pointer-events-auto z-40"
        onClick={onClose}
      />

      <motion.div
        initial={{ opacity: 0, x: 60, scale: 0.95 }}
        animate={{ opacity: 1, x: 0, scale: 1 }}
        exit={{ opacity: 0, x: 60, scale: 0.95 }}
        transition={{ type: "spring", damping: 25, stiffness: 350 }}
        style={{ zIndex: 60 }}
        className="relative mr-[17rem] w-[320px] bg-[#121212] border border-white/10 rounded-[32px] p-7 shadow-[0_32px_64px_rgba(0,0,0,0.8)] pointer-events-auto"
      >
        <button
          onClick={onClose}
          className="absolute top-4 right-4 h-8 w-8 flex items-center justify-center rounded-full hover:bg-white/10 text-zinc-500 hover:text-white transition-all font-bold"
        >
          ×
        </button>

        <div className="flex flex-col items-center text-center gap-4">
          <div className="h-24 w-24 rounded-2xl bg-gradient-to-br from-zinc-800 to-black border border-white/5 flex items-center justify-center overflow-hidden shadow-xl">
            {friend.avatarUrl ? (
              <img src={friend.avatarUrl} className="h-20 w-20 object-contain" />
            ) : (
              <span className="text-3xl font-black text-white/20">{friend.displayName[0].toUpperCase()}</span>
            )}
          </div>

          <div className="space-y-1">
            <h4 className="text-xl font-bold tracking-tight text-white">
              {nickname || friend.displayName}
            </h4>
            {nickname && (
              <p className="text-xs text-zinc-500 font-medium">Original: {friend.displayName}</p>
            )}
            <p className={`text-[10px] font-black tracking-widest uppercase ${friend.online ? 'text-green-500' : 'text-zinc-600'}`}>
              {friend.online ? 'Live System' : 'System Offline'}
            </p>
          </div>

          <div className="w-full space-y-2 mt-4">
            <AnimatePresence mode="wait">
              {editingNick ? (
                <motion.div
                  key="editing"
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: "auto", opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  className="overflow-hidden"
                >
                  <div className="flex flex-col gap-2 py-1">
                    <input
                      autoFocus
                      maxLength={10}
                      value={nickInput}
                      onChange={(e) => setNickInput(e.target.value)}
                      placeholder="New Nickname..."
                      className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-sm text-white outline-none focus:border-purple-500/50 transition-all font-medium"
                    />
                    <div className="flex gap-2">
                      <button
                        onClick={() => { onSaveNickname(nickInput); setEditingNick(false); }}
                        className="flex-1 py-2.5 rounded-xl bg-purple-600 hover:bg-purple-500 text-white text-xs font-black transition-all"
                      >
                        SAVE
                      </button>
                      <button
                        onClick={() => setEditingNick(false)}
                        className="flex-1 py-2.5 rounded-xl bg-white/5 hover:bg-white/10 text-zinc-400 text-xs font-black transition-all"
                      >
                        CANCEL
                      </button>
                    </div>
                  </div>
                </motion.div>
              ) : (
                <motion.button
                  key="button"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  onClick={() => setEditingNick(true)}
                  className="w-full flex items-center justify-center gap-2 py-3 rounded-xl bg-white/5 hover:bg-white/10 text-zinc-300 text-xs font-black transition-all border border-white/5"
                >
                  ADD NICKNAME
                </motion.button>
              )}
            </AnimatePresence>

            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={onBlock}
                className="py-3 rounded-xl bg-zinc-950/50 hover:bg-red-950/20 text-red-400/60 hover:text-red-400 text-[10px] font-black transition-all border border-white/5"
              >
                BLOCK
              </button>
              <button
                onClick={onRemove}
                className="py-3 rounded-xl bg-zinc-950/50 hover:bg-zinc-800 text-zinc-500 hover:text-zinc-200 text-[10px] font-black transition-all border border-white/5"
              >
                REMOVE
              </button>
            </div>
          </div>
        </div>
      </motion.div>
    </div>,
    document.body
  );
}
