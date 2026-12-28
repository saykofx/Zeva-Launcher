import { useEffect, useState, useCallback, useRef, useMemo } from "react";
import { ConnectionState, useSocket } from "../../lib/socket";
import { useUserStore } from "../../store/user";
import {
  cosmeticIconUrl,
  fetchCosmeticDetails,
  parseCosmeticId,
} from "../../lib/cosmetics";

interface ShopItem {
  id: string;
  price: number;
}

interface ItemDetails {
  name: string;
  rarity: { value: string };
  type: { value: string };
  description?: string;
  series?: { value: string };
}

interface ShopData {
  [sectionName: string]: ShopItem[];
}

type StorefrontPayload = Record<string, { Id: string; Price: number }[]>;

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

export function ShopView() {
  const [data, setData] = useState<ShopData>({});
  const [itemDetails, setItemDetails] = useState<{
    [key: string]: ItemDetails;
  }>({});
  const [loading, setLoading] = useState(true);
  const [imageErrors, setImageErrors] = useState<{ [key: string]: boolean }>(
    {}
  );
  const [error, setError] = useState<string | null>(null);
  const [retryCount, setRetryCount] = useState(0);

  const currentUser = useUserStore((s) => s.currentUser);
  const accessToken = useUserStore((s) => s.accessToken);
  const { send, onMessage, state, reconnect } = useSocket();

  const backendUnavailableMessage =
    "Backend inaccessible — lance le backend Zeva (ports 3551 et 9999)";

  const handleRetryConnection = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      await reconnect();
    } catch {
      setLoading(false);
      setError(backendUnavailableMessage);
    }
  }, [reconnect, backendUnavailableMessage]);

  const itemDetailsRef = useRef(itemDetails);
  itemDetailsRef.current = itemDetails;

  const fetchItemDetails = useCallback(async (itemId: string) => {
    const id = parseCosmeticId(itemId);
    const prev = itemDetailsRef.current[id];
    if (prev && prev.name !== "Unknown Item") return;

    const remote = await fetchCosmeticDetails(itemId);
    if (remote) {
      setItemDetails((p) => ({
        ...p,
        [id]: {
          name: remote.name,
          rarity: { value: remote.rarity.value },
          type: { value: remote.type.displayValue },
          description: remote.description,
        },
      }));
      return;
    }

    setItemDetails((p) => ({
      ...p,
      [id]: {
        name: id.replace(/_/g, " "),
        rarity: { value: "common" },
        type: { value: itemId.split(":")[0] || "outfit" },
      },
    }));
  }, []);

  useEffect(() => {
    if (
      state === ConnectionState.ERROR ||
      state === ConnectionState.DISCONNECTED
    ) {
      setLoading(false);
      setError(backendUnavailableMessage);
      return;
    }

    if (
      state === ConnectionState.CONNECTING ||
      state === ConnectionState.RECONNECTING
    ) {
      setLoading(true);
      setError(null);
    }
  }, [state, backendUnavailableMessage]);

  useEffect(() => {
    if (state !== ConnectionState.CONNECTED) return;
    setLoading(true);
    setError(null);
    const unsub = onMessage("storefront", async (event) => {
      try {
        const payload = event.payload as StorefrontPayload;
        if (!payload || typeof payload !== "object") {
          return;
        }

        const newData: ShopData = {};
        for (const [sectionName, items] of Object.entries(payload)) {
          if (!Array.isArray(items)) continue;
          
          newData[sectionName] = items.map((item) => ({
            id: item.Id,
            price: item.Price,
          }));
        }

        setData(newData);
        setLoading(false);
        setError(null);
      } catch (err) {
        console.error("Failed to handle storefront data:", err);
        setError("Failed to load shop items");
        setLoading(false);
      }
    });

    send({
      type: "request_storefront",
      timestamp: Date.now(),
    }).catch((err) => {
      console.error("Failed to fetch shop data:", err);
      setError(
        err instanceof Error ? err.message : "Failed to load shop service"
      );
      setLoading(false);
    });

    return unsub;
  }, [state, onMessage, send]);

  useEffect(() => {
    if (error && state === ConnectionState.CONNECTED) {
      const timer = setTimeout(() => {
        setRetryCount((prev) => prev + 1);
      }, 2000);
      return () => clearTimeout(timer);
    }
  }, [error, state]);

  useEffect(() => {
    if (retryCount === 0 || state !== ConnectionState.CONNECTED) return;
    send({
      type: "request_storefront",
      timestamp: Date.now(),
    }).catch((err) => {
      setError(
        err instanceof Error ? err.message : "Failed to load shop service"
      );
      setLoading(false);
    });
  }, [retryCount, state, send]);

  useEffect(() => {
    if (state !== ConnectionState.CONNECTED) return;

    const refreshInterval = setInterval(async () => {
      try {
        await send({
          type: "request_storefront",
          timestamp: Date.now(),
        });
      } catch (err) {
        console.error("Failed to refresh shop data:", err);
      }
    }, 300000);

    return () => clearInterval(refreshInterval);
  }, [state, send]);

  useEffect(() => {
    const allItems = Object.values(data).flat();
    for (const item of allItems) {
      void fetchItemDetails(item.id);
    }
  }, [data, fetchItemDetails]);

  const handleImageError = useCallback((id: string) => {
    setImageErrors((prev) => ({ ...prev, [id]: true }));
  }, []);

  const getRarityConfig = useCallback((rarity: string) => {
    const rarityConfigs: {
      [key: string]: {
        borderColor: string;
        shadowColor: string;
        glowColor: string;
      };
    } = {
      common: {
        borderColor: "#64748b",
        shadowColor: "rgba(100, 116, 139, 0.4)",
        glowColor: "rgba(100, 116, 139, 0.6)",
      },
      uncommon: {
        borderColor: "#10B981",
        shadowColor: "rgba(16, 185, 129, 0.5)",
        glowColor: "rgba(16, 185, 129, 0.8)",
      },
      rare: {
        borderColor: "#3B82F6",
        shadowColor: "rgba(59, 130, 246, 0.5)",
        glowColor: "rgba(59, 130, 246, 0.8)",
      },
      epic: {
        borderColor: "#8B5CF6",
        shadowColor: "rgba(139, 92, 246, 0.6)",
        glowColor: "rgba(139, 92, 246, 0.9)",
      },
      legendary: {
        borderColor: "#F59E0B",
        shadowColor: "rgba(245, 158, 11, 0.7)",
        glowColor: "rgba(245, 158, 11, 1)",
      },
      "icon series": {
        borderColor: "#06B6D4",
        shadowColor: "rgba(6, 182, 212, 0.6)",
        glowColor: "rgba(6, 182, 212, 0.9)",
      },
      "gaming legends": {
        borderColor: "#EC4899",
        shadowColor: "rgba(236, 72, 153, 0.6)",
        glowColor: "rgba(236, 72, 153, 0.9)",
      },
    };
    return rarityConfigs[rarity?.toLowerCase()] || rarityConfigs.common;
  }, []);

  const softenRgba = useCallback((color: string, alphaScale: number) => {
    const match = color.match(
      /rgba\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*,\s*([\d.]+)\s*\)/
    );
    if (!match) return color;
    const [, r, g, b, a] = match;
    const softened = Math.max(0.06, Number(a) * alphaScale);
    return `rgba(${r}, ${g}, ${b}, ${softened.toFixed(3)})`;
  }, []);

  const getItemType = useCallback((type: string) => {
    const typeMap: { [key: string]: string } = {
      outfit: "Outfit",
      backpack: "Back Bling",
      pickaxe: "Pickaxe",
      glider: "Glider",
      wrap: "Wrap",
      emote: "Emote",
      dance: "Emote",
      expression: "Emote",
      music: "Music",
      loading: "Loading Screen",
      spray: "Spray",
      banner: "Banner",
      toy: "Toy",
      pet: "Pet",
      contrail: "Contrail",
      bundle: "Bundle",
    };
    return typeMap[type?.toLowerCase()] || type;
  }, []);

  const renderShopItem = useCallback(
    (item: ShopItem, index: number, isDaily: boolean = false) => {
      const id = item.id.split(":")[1];
      const details = itemDetails[id];

      if (!details || imageErrors[id]) return null;

      const icon = cosmeticIconUrl(id);
      const price = item.price ?? 0;
      const rarity = details.rarity?.value || "common";
      const rarityConfig = getRarityConfig(rarity);
      const itemType = getItemType(details.type?.value || "");

      return (
        <div
          key={item.id}
          className="relative group cursor-pointer"
          style={{
            width: "100%",
            animation: `fadeInUp ${0.4 + index * 0.08}s ease-out`,
          }}
        >
          <div
            className="bg-black/35 backdrop-blur-xl border-2 border-white/10 rounded-lg shadow-lg h-full relative transition-all duration-200 hover:border-opacity-100 hover:shadow-2xl hover:-translate-y-1"
            style={{
              boxShadow: "0 6px 22px rgba(0, 0, 0, 0.28)",
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.borderColor = rarityConfig.borderColor;
              e.currentTarget.style.boxShadow = `0 14px 34px ${softenRgba(
                rarityConfig.shadowColor,
                0.42
              )}, 0 0 58px ${softenRgba(
                rarityConfig.glowColor,
                0.24
              )}, 0 0 0 1px ${softenRgba(rarityConfig.shadowColor, 0.6)}`;
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.borderColor = "rgba(255, 255, 255, 0.1)";
              e.currentTarget.style.boxShadow = "0 6px 22px rgba(0, 0, 0, 0.28)";
            }}
          >
            <div
              className={`relative ${
                isDaily ? "h-[140px]" : "h-35"
              } bg-gradient-to-b from-white/[0.06] via-white/[0.02] to-black/30 rounded-t-lg`}
            >
              <div className="flex relative items-center justify-center h-full w-full transition-transform duration-200">
                <img
                  src={icon}
                  alt={details.name}
                  className="max-w-full relative max-h-full object-cover"
                  onError={() => handleImageError(id)}
                />
              </div>
            </div>
            <div className="p-3 bg-black/20 backdrop-blur-md relative border-t-2 rounded-b-lg border-white/10">
              <h3 className="font-semibold text-neutral-100 relative text-sm mb-1 truncate">
                {details.name}
              </h3>
              <div className="flex relative items-center justify-between gap-2 mb-2">
                <span className="text-neutral-400 relative text-xs uppercase font-medium">
                  {itemType}
                </span>
                <span
                  className="text-xs relative font-bold px-2 py-1 rounded max-w-[100px] truncate"
                  title={rarity.toUpperCase()}
                  style={{
                    color: rarityConfig.borderColor,
                    backgroundColor: rarityConfig.shadowColor,
                    display: "inline-block",
                    textOverflow: "ellipsis",
                    whiteSpace: "nowrap",
                  }}
                >
                  {rarity.toUpperCase()}
                </span>
              </div>
              <div className="flex items-center relative justify-start gap-1 mt-2">
                <img
                  src="https://image.fnbr.co/price/icon_vbucks_50x.png"
                  height={16}
                  width={16}
                  className="h-4 w-4"
                  alt="vbucks"
                />
                <span className="font-bold text-sm text-neutral-100">
                  {price === 0 ? "FREE" : price.toLocaleString()}
                </span>
              </div>
            </div>

            <div
              className="absolute inset-0 pointer-events-none rounded-lg opacity-0 group-hover:opacity-10 transition-opacity duration-200"
              style={{
                background: `linear-gradient(135deg, ${rarityConfig.shadowColor} 0%, transparent 50%, ${rarityConfig.shadowColor} 100%)`,
              }}
            />
          </div>
        </div>
      );
    },
    [
      itemDetails,
      imageErrors,
      getRarityConfig,
      getItemType,
      handleImageError,
      softenRgba,
    ]
  );

  const sections = useMemo(() => {
    return Object.entries(data).map(([name, items]) => {
      const validItems = items.filter(
        (item) =>
          itemDetails[item.id.split(":")[1]] &&
          !imageErrors[item.id.split(":")[1]]
      );
      return { name, items: validItems };
    }).filter(s => s.items.length > 0);
  }, [data, itemDetails, imageErrors]);

  const vbucksBalance = useMemo(() => {
    const fromUser = Number((currentUser as any)?.profile?.common_core?.vbucks);
    if (Number.isFinite(fromUser)) return Math.max(0, Math.floor(fromUser));

    if (!accessToken) return 0;
    const payload = decodeJwtPayload(accessToken);
    const fromToken = Number(
      (payload as any)?.profile?.common_core?.vbucks ??
        (payload as any)?.common_core?.vbucks
    );
    if (Number.isFinite(fromToken)) return Math.max(0, Math.floor(fromToken));
    return 0;
  }, [currentUser, accessToken]);

  if (loading) {
    return (
      <div className="w-full h-full flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-slate-400 mx-auto mb-4"></div>
          <p className="text-neutral-300">Loading shop data...</p>
          <p className="text-neutral-500 text-sm mt-2">
            Status: {state}
            {state === ConnectionState.CONNECTING && (
              <span className="ml-2">Connecting...</span>
            )}
          </p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="w-full h-full flex items-center justify-center">
        <div className="text-center">
          <div className="text-red-400 text-lg font-medium mb-2">
            {state === ConnectionState.CONNECTED ? "Loading Error" : "Connection Error"}
          </div>
          <div className="text-neutral-400 text-sm mb-4">{error}</div>
          <button
            type="button"
            onClick={() => void handleRetryConnection()}
            className="rounded-lg border border-white/15 bg-white/10 px-4 py-2 text-sm text-neutral-200 transition hover:bg-white/15"
          >
            Réessayer
          </button>
          <div className="text-neutral-500 text-xs mt-3">
            Status: {state}
            {state === ConnectionState.CONNECTED && (
              <span className="ml-2">Retrying...</span>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full h-full">
      <div
        className="h-full overflow-auto p-4 text-neutral-100 md:p-6"
      >
      <style>{`
        @keyframes fadeInUp {
          from {
            opacity: 0;
            transform: translateY(30px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }
        
        ::-webkit-scrollbar {
          width: 6px;
          height: 6px;
        }
        ::-webkit-scrollbar-track {
          background: transparent;
        }
        ::-webkit-scrollbar-thumb {
          background: rgba(100, 116, 139, 0.4);
          border-radius: 3px;
        }
        ::-webkit-scrollbar-thumb:hover {
          background: rgba(100, 116, 139, 0.6);
        }
      `}</style>

        <div className="h-full flex flex-col gap-4 relative">
        <div>
          <div className="mb-2 flex items-start justify-between gap-3">
            <div>
              <h2 className="bg-gradient-to-b from-white to-white/50 bg-clip-text text-3xl font-bold uppercase tracking-wide text-transparent">
                ITEM SHOP
              </h2>
              <p className="mt-1 text-sm text-stone-400">
                View the cosmetics inside of the item shop without having to launch
                Zeva.
              </p>
            </div>

            <div className="shrink-0 rounded-2xl border border-white/15 bg-black/35 px-3 py-2 backdrop-blur-xl shadow-[0_12px_30px_-16px_rgba(0,0,0,0.8)]">
              <div className="flex items-center gap-2">
                <img
                  src="https://image.fnbr.co/price/icon_vbucks_50x.png"
                  alt="V-Bucks"
                  className="h-6 w-6"
                  loading="eager"
                  decoding="async"
                />
                <span className="text-lg font-semibold tracking-tight text-zinc-100">
                  {vbucksBalance.toLocaleString()}
                </span>
              </div>
            </div>
          </div>

          <div className="mt-3 h-px w-full bg-gradient-to-r from-transparent via-white/15 to-transparent" />
        </div>
        {sections.map((section) => (
          <div key={section.name} className="flex-1 relative">
            <div className="flex items-center gap-3 mb-4 relative">
            <div
              className="h-8 w-1 rounded-full bg-gradient-to-b from-white/40 to-white/5"
            />
            <h2 className="text-xl md:text-2xl font-bold uppercase tracking-wider text-neutral-100">
              {section.name}
            </h2>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3 md:gap-2 mb-8">
              {section.items.map((item, index) => renderShopItem(item, index, section.name.toLowerCase().includes("daily")))}
            </div>
          </div>
        ))}

        {sections.length === 0 && !loading && (
          <div className="flex items-center justify-center h-full">
            <div className="text-center">
              <p className="text-neutral-400 text-lg">No items available</p>
              <p className="text-neutral-500 text-sm mt-2">
                The shop might be updating or there was an error loading items.
              </p>
            </div>
          </div>
        )}
        </div>
      </div>
    </div>
  );
}
