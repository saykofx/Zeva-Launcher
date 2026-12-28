"use client";

import type React from "react";
import { useEffect, useState, useCallback, useRef } from "react";
import { motion } from "framer-motion";
import { RefreshCw } from "lucide-react";
import {
  ConnectionState,
  type IncomingEvent,
  useSocket,
} from "../../lib/socket";
import { useGeneralStore } from "../../store/general";


interface LeaderboardEntry {
  username: string;
  hype: number;
}

export const LeaderboardPage: React.FC = () => {
  const send = useSocket((s) => s.send);
  const onMessage = useSocket((s) => s.onMessage);
  const connectionState = useSocket((s) => s.state);
  const isConnected = connectionState === ConnectionState.CONNECTED;
  const [leaderboardData, setLeaderboardData] = useState<LeaderboardEntry[]>(
    []
  );
  const [serverLastUpdated, setServerLastUpdated] = useState<number | null>(
    null
  );
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [hasNoData, setHasNoData] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [nextRefreshAt, setNextRefreshAt] = useState<number | null>(null);
  const [nowTick, setNowTick] = useState(Date.now());
  const { setLastLeaderboardUpdate } = useGeneralStore();
  const connectedRef = useRef(isConnected);
  connectedRef.current = isConnected;

  const ITEMS_PER_PAGE = 25;
  const UPDATE_INTERVAL = 10 * 60 * 1000;

  const handleLeaderboardData = useCallback(
    (event: IncomingEvent) => {
      if (
        event.payload &&
        typeof event.payload === "object" &&
        "data" in event.payload
      ) {
        const response = event.payload;
        if (Array.isArray(response.data)) {
          setLeaderboardData(response.data);
          setServerLastUpdated(response.lastUpdated as number);
          setIsLoading(false);
          setError(null);
          setHasNoData(response.data.length === 0);
          setLastLeaderboardUpdate(Date.now());
          setNextRefreshAt(Date.now() + UPDATE_INTERVAL);
        } else {
          setError("Invalid leaderboard data received");
          setIsLoading(false);
          setHasNoData(false);
        }
      } else if (event.payload && Array.isArray(event.payload)) {
        setLeaderboardData(event.payload);
        setServerLastUpdated(Date.now());
        setIsLoading(false);
        setError(null);
        setHasNoData(event.payload.length === 0);
        setLastLeaderboardUpdate(Date.now());
        setNextRefreshAt(Date.now() + UPDATE_INTERVAL);
      } else {
        setError("Invalid leaderboard data received");
        setIsLoading(false);
        setHasNoData(false);
      }
    },
    [setLastLeaderboardUpdate, UPDATE_INTERVAL]
  );

  const handleErrorResponse = useCallback((event: IncomingEvent) => {
    if (event.id && event.id.startsWith("leaderboard_")) {
      const errorMessage = event.message || "Unknown error";

      if (
        errorMessage.toLowerCase().includes("no leaderboard data") ||
        errorMessage.toLowerCase().includes("no stats found")
      ) {
        setLeaderboardData([]);
        setHasNoData(true);
        setError(null);
      } else {
        setError(`Failed to load leaderboard: ${errorMessage}`);
        setHasNoData(false);
      }

      setIsLoading(false);
    }
  }, []);

  const requestLeaderboard = useCallback(async () => {
    if (!connectedRef.current) {
      setError("Not connected to server");
      return;
    }
    try {
      setIsLoading(true);
      setError(null);
      setHasNoData(false);
      await send({
        type: "request_leaderboard",
        timestamp: Date.now(),
        id: `leaderboard_${Date.now()}`,
      });
    } catch {
      setError("Failed to request leaderboard data");
      setIsLoading(false);
    }
  }, [send]);

  useEffect(() => {
    const cleanupLeaderboard = onMessage("leaderboard", handleLeaderboardData);
    const cleanupError = onMessage("error", handleErrorResponse);

    return () => {
      cleanupLeaderboard();
      cleanupError();
    };
  }, [onMessage, handleLeaderboardData, handleErrorResponse]);

  // Fetch on connect + auto-refresh every 10 minutes
  useEffect(() => {
    if (!isConnected) return;

    void requestLeaderboard();
    setNextRefreshAt(Date.now() + UPDATE_INTERVAL);

    const interval = setInterval(() => {
      if (connectedRef.current) {
        void requestLeaderboard();
      }
    }, UPDATE_INTERVAL);

    return () => clearInterval(interval);
  }, [isConnected, requestLeaderboard, UPDATE_INTERVAL]);

  // Tick once per second for the countdown label
  useEffect(() => {
    const tick = setInterval(() => setNowTick(Date.now()), 1000);
    return () => clearInterval(tick);
  }, []);

  const displayData = leaderboardData
    .filter(
      (entry) =>
        entry.username &&
        entry.username.toLowerCase() !== "unknown" &&
        entry.username.trim() !== ""
    )
    .map((entry, index) => ({
      id: index + 1,
      username: entry.username,
      hype: entry.hype || 0,
    }));

  const totalPages = Math.ceil(displayData.length / ITEMS_PER_PAGE);
  const startIndex = (currentPage - 1) * ITEMS_PER_PAGE;
  const endIndex = startIndex + ITEMS_PER_PAGE;
  const paginatedData = displayData.slice(startIndex, endIndex);

  const formatHype = (value: number) => {
    if (value >= 1000000) {
      return `${(value / 1000000).toFixed(1)}M`;
    } else if (value >= 1000) {
      return `${(value / 1000).toFixed(1)}K`;
    }
    return value.toLocaleString();
  };

  const getRankColor = (index: number) => {
    switch (index) {
      case 0:
        return "text-yellow-400";
      case 1:
        return "text-gray-300";
      case 2:
        return "text-amber-700";
      default:
        return "text-stone-400";
    }
  };

  const msUntilRefresh =
    nextRefreshAt != null ? Math.max(0, nextRefreshAt - nowTick) : null;
  const refreshCountdown =
    msUntilRefresh == null
      ? null
      : `${Math.floor(msUntilRefresh / 60000)}:${String(
          Math.floor((msUntilRefresh % 60000) / 1000)
        ).padStart(2, "0")}`;

  const RefreshButton = ({ className = "" }: { className?: string }) => (
    <button
      type="button"
      onClick={() => void requestLeaderboard()}
      disabled={isLoading || !isConnected}
      className={`inline-flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-500 disabled:bg-blue-900/60 disabled:cursor-not-allowed enabled:cursor-pointer text-white rounded-lg transition-colors text-sm font-medium ${className}`}
    >
      <RefreshCw className={`h-4 w-4 ${isLoading ? "animate-spin" : ""}`} />
      {isLoading ? "Refreshing..." : "Refresh"}
    </button>
  );

  const EmptyState = () => (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="flex flex-col items-center justify-center py-16 px-4"
    >
      <h3 className="text-xl font-semibold text-stone-300 mb-4">
        No leaderboard data found
      </h3>
      <RefreshButton />
    </motion.div>
  );

  return (
    <div className="p-4">
      <div className="flex flex-col justify-between items-start mb-6 w-full">
        <div className="w-full flex flex-row gap-4 items-center justify-between min-w-[200px] pb-4">
          <div className="flex-1 flex-col">
            <div className="flex items-center gap-3 flex-wrap">
              <h2 className="text-xl font-bold tracking-wider text-white uppercase text-shadow-sm">
                Top Players
              </h2>
              {isLoading && (
                <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-stone-400"></div>
              )}
              <RefreshButton />
            </div>
            <p className="text-sm font-medium text-stone-400 mt-1 mb-2">
              The highest Hype scores across the master division.
            </p>
            <div className="flex items-center gap-3 text-[11px] font-medium tracking-wide flex-wrap">
              {serverLastUpdated && (
                <span className="text-stone-500 bg-stone-900/50 px-2 py-0.5 rounded border border-white/5">
                  Last updated:{" "}
                  {new Date(serverLastUpdated).toLocaleTimeString()}
                </span>
              )}
              {refreshCountdown && isConnected && (
                <span className="text-stone-500 bg-stone-900/50 px-2 py-0.5 rounded border border-white/5">
                  Auto-refresh in {refreshCountdown}
                </span>
              )}
              {isConnected ? (
                <span className="text-emerald-500/80">LIVE</span>
              ) : (
                <span className="text-amber-500/80">OFFLINE</span>
              )}
            </div>
            {error && (
              <div className="flex items-center gap-2 mt-2">
                <p className="text-sm text-red-400/90">{error}</p>
                <button
                  type="button"
                  onClick={() => void requestLeaderboard()}
                  className="text-xs text-blue-400/80 hover:text-blue-300 underline cursor-pointer"
                >
                  Retry
                </button>
              </div>
            )}
          </div>
          <div className="flex justify-center items-center drop-shadow-2xl">
            <img 
              src="/arena.png" 
              className="h-16 w-auto object-contain select-none" 
              alt="Arena Division" 
            />
          </div>
        </div>
        <div className="border-b flex-row border-white/5 w-full" />
      </div>

      {hasNoData && !isLoading && !error ? (
        <EmptyState />
      ) : (
        <>
          <div className="space-y-2">
            {paginatedData.map((player, index) => (
              <motion.div
                key={player.id}
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: index * 0.05 + 0.1, duration: 0.4 }}
                whileHover={{ x: 4, transition: { duration: 0.2 }, backgroundColor: "rgba(0,0,0,0.5)" }}
                className="bg-black/30 backdrop-blur-md rounded-lg p-3 border border-white/5 transition-all duration-200 transform-gpu flex items-center justify-between group overflow-hidden relative"
              >
                <div className="shimmer-overlay" />
                <div className="flex items-center gap-4 flex-1">
                  <span
                    className={`text-lg font-bold w-8 text-center drop-shadow-md ${getRankColor(
                      startIndex + index
                    )}`}
                  >
                    #{startIndex + index + 1}
                  </span>
                  <span className="text-white font-semibold text-[15px] tracking-wide">
                    {player.username}
                  </span>
                </div>
                <div className="flex flex-col text-right justify-center min-w-[100px]">
                  <div className="text-[15px] font-bold text-white tracking-wide">
                    {formatHype(player.hype)}
                  </div>
                  <div className="text-[10px] text-stone-500 font-bold uppercase tracking-widest mt-0.5">
                    Hype
                  </div>
                </div>
              </motion.div>
            ))}
          </div>

          {totalPages > 1 && (
            <div className="mt-6 flex justify-center items-center gap-2">
              <button
                onClick={() => setCurrentPage(Math.max(1, currentPage - 1))}
                disabled={currentPage === 1}
                className="px-3 py-1 bg-stone-700 hover:bg-stone-600 disabled:bg-stone-800 disabled:cursor-not-allowed text-white rounded text-sm transition-colors"
              >
                Previous
              </button>
              <div className="flex items-center gap-1">
                {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                  let pageNum;
                  if (totalPages <= 5) {
                    pageNum = i + 1;
                  } else if (currentPage <= 3) {
                    pageNum = i + 1;
                  } else if (currentPage >= totalPages - 2) {
                    pageNum = totalPages - 4 + i;
                  } else {
                    pageNum = currentPage - 2 + i;
                  }
                  return (
                    <button
                      key={pageNum}
                      onClick={() => setCurrentPage(pageNum)}
                      className={`px-3 py-1 rounded text-sm transition-colors ${
                        currentPage === pageNum
                          ? "bg-blue-600 text-white"
                          : "bg-stone-700 hover:bg-stone-600 text-stone-300"
                      }`}
                    >
                      {pageNum}
                    </button>
                  );
                })}
                {totalPages > 5 && currentPage < totalPages - 2 && (
                  <>
                    <span className="text-stone-500 px-1">...</span>
                    <button
                      onClick={() => setCurrentPage(totalPages)}
                      className="px-3 py-1 bg-stone-700 hover:bg-stone-600 text-stone-300 rounded text-sm transition-colors"
                    >
                      {totalPages}
                    </button>
                  </>
                )}
              </div>
              <button
                onClick={() =>
                  setCurrentPage(Math.min(totalPages, currentPage + 1))
                }
                disabled={currentPage === totalPages}
                className="px-3 py-1 bg-stone-700 hover:bg-stone-600 disabled:bg-stone-800 disabled:cursor-not-allowed text-white rounded text-sm transition-colors"
              >
                Next
              </button>
              <div className="ml-4 text-sm text-stone-400">
                Page {currentPage} of {totalPages} ({displayData.length}{" "}
                players)
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
};
