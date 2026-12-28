import {
  Home,
  Library,
  Settings,
  User,
  Users,
  ShoppingCart,
  LogOut,
  Clock,
  Loader2,
  Gem,
  Trophy,
} from "lucide-react";
import { useAuth, useUserSession } from "../hooks/useAuth";
import { useState, useRef, useEffect, useLayoutEffect, useCallback } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "framer-motion";

interface SidebarProps {
  activeTab: string;
  onTabChange: (tab: string) => void;
}

export default function Sidebar({ activeTab, onTabChange }: SidebarProps) {
  const user = useAuth();
  const userValidation = useUserSession();
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const [profileTimedOut, setProfileTimedOut] = useState(false);
  const [menuBox, setMenuBox] = useState<{
    left: number;
    bottom: number;
  } | null>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);

  const updateMenuPosition = useCallback(() => {
    if (!buttonRef.current) return;
    const r = buttonRef.current.getBoundingClientRect();
    setMenuBox({
      left: r.right + 8,
      bottom: window.innerHeight - r.bottom,
    });
  }, []);

  useLayoutEffect(() => {
    if (!isProfileOpen) return;
    updateMenuPosition();
    const onScrollOrResize = () => updateMenuPosition();
    window.addEventListener("resize", onScrollOrResize);
    window.addEventListener("scroll", onScrollOrResize, true);
    return () => {
      window.removeEventListener("resize", onScrollOrResize);
      window.removeEventListener("scroll", onScrollOrResize, true);
    };
  }, [isProfileOpen, updateMenuPosition]);

  const toggleProfileMenu = () => {
    setIsProfileOpen((open) => {
      if (open) return false;
      if (buttonRef.current) {
        const r = buttonRef.current.getBoundingClientRect();
        setMenuBox({
          left: r.right + 8,
          bottom: window.innerHeight - r.bottom,
        });
      }
      return true;
    });
  };

  const isLoading =
    user !== null && typeof user === "object" && "loading" in user;
  const isAuthenticated = user !== null && !isLoading;
  const userData = isAuthenticated ? user : null;
  const showProfileSpinner = isLoading && !profileTimedOut;
  const offlineProfile = isLoading && profileTimedOut;

  useEffect(() => {
    if (!isLoading) {
      setProfileTimedOut(false);
      return;
    }

    const timer = window.setTimeout(() => {
      setProfileTimedOut(true);
    }, 8000);

    return () => window.clearTimeout(timer);
  }, [isLoading]);
  const normalizedRoles = Array.isArray(userData?.roles?.list)
    ? userData.roles.list.map((role) => String(role).toLowerCase())
    : [];
  const ROLE_IDS = {
    ultimate: "1464567560459653213",
    crystal: "1464567562372382760",
    starterPack: "1464567567308820572",
  } as const;
  const roleBadgeLabel = normalizedRoles.includes(ROLE_IDS.ultimate)
    ? "Ultimate"
    : normalizedRoles.includes(ROLE_IDS.crystal)
      ? "Crystal"
      : normalizedRoles.includes(ROLE_IDS.starterPack)
        ? "Starter Pack"
        : userData?.discord?.isDonator
          ? "Donator"
          : null;
  const showUltimateBadge = Boolean(roleBadgeLabel);
  const roleBadgeClass =
    roleBadgeLabel === "Ultimate"
      ? "bg-gradient-to-r from-[#6d5efc] to-[#67b7ff]"
      : roleBadgeLabel === "Crystal"
        ? "bg-gradient-to-r from-[#7b2ff7] to-[#c700ff]"
        : roleBadgeLabel === "Starter Pack"
          ? "bg-gradient-to-r from-[#ff9966] to-[#b8e1dc]"
          : "bg-white/[0.08]";

  const sidebarItems = [
    { icon: Home, label: "Home", id: "home" },
    { icon: Library, label: "Library", id: "library" },
    { icon: Users, label: "Friends", id: "friends" },
    { icon: Trophy, label: "Leaderboard", id: "leaderboard" },
  ];

  const customizationItems = [
    { icon: ShoppingCart, label: "Item Shop", id: "shop" },
  ];

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        dropdownRef.current &&
        buttonRef.current &&
        !dropdownRef.current.contains(event.target as Node) &&
        !buttonRef.current.contains(event.target as Node)
      ) {
        setIsProfileOpen(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, []);

  useEffect(() => {
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setIsProfileOpen(false);
      }
    };

    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("keydown", handleEscape);
    };
  }, []);

  const handleLogout = () => {
    if (userValidation.hasValidSession()) {
      userValidation.logout();
    }
    setIsProfileOpen(false);
    setMenuBox(null);
  };

  const navBtn = (active: boolean) =>
    `flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition-all duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-white/20 ${
      active
        ? "bg-stone-800/50 text-zinc-100 shadow-inner shadow-black/20"
        : "text-slate-400 hover:bg-stone-800/35 hover:text-slate-200"
    }`;

  return (
    <div className="flex h-full w-[3.25rem] shrink-0 flex-col border-r border-stone-700/30 bg-stone-900/30 backdrop-blur-sm">
      <div className="flex flex-shrink-0 justify-center px-2 pb-2 pt-3">
        <img
          src="/app-logo.png"
          className="h-8 w-8 object-contain"
          alt=""
          width={32}
          height={32}
        />
      </div>

      <div className="scrollbar-thin scrollbar-track-transparent scrollbar-thumb-stone-700/50 hover:scrollbar-thumb-slate-600/70 flex min-h-0 flex-1 flex-col overflow-y-auto">
        <div className="flex flex-col items-center gap-1.5 px-2 pb-2">
          {sidebarItems.map((item) => (
            <button
              key={item.id}
              type="button"
              title={item.label}
              aria-label={item.label}
              aria-current={activeTab === item.id ? "page" : undefined}
              onClick={() => onTabChange(item.id)}
              className={navBtn(activeTab === item.id)}
            >
              <item.icon className="h-[18px] w-[18px] shrink-0 stroke-[1.5]" />
            </button>
          ))}
        </div>

        <div className="mx-2 border-t border-stone-700/35" />

        <div className="flex flex-col items-center gap-1.5 px-2 py-2">
          {customizationItems.map((item) => (
            <button
              key={item.id}
              type="button"
              title={item.label}
              aria-label={item.label}
              aria-current={activeTab === item.id ? "page" : undefined}
              onClick={() => onTabChange(item.id)}
              className={navBtn(activeTab === item.id)}
            >
              <item.icon className="h-[18px] w-[18px] shrink-0 stroke-[1.5]" />
            </button>
          ))}
        </div>
      </div>

      <div className="relative flex flex-shrink-0 flex-col items-center border-t border-stone-700/30 p-2">
        {showProfileSpinner ? (
          <button
            type="button"
            onClick={handleLogout}
            className="group relative flex h-10 w-10 items-center justify-center rounded-full border border-stone-700/30 bg-gradient-to-br from-stone-800 via-slate-900 to-zinc-950 shadow-lg transition-all duration-200 hover:border-red-500/40 focus:outline-none focus-visible:ring-2 focus-visible:ring-red-500/30"
            title="Connecting… (click to sign out)"
            aria-label="Connecting, click to sign out"
          >
            <Loader2 className="h-4 w-4 animate-spin text-slate-300 group-hover:hidden" />
            <LogOut className="hidden h-4 w-4 text-red-400 group-hover:block" />
          </button>
        ) : offlineProfile ? (
          <div
            className="relative flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full border border-amber-700/40 shadow-lg shadow-gray-900/40"
            title="Hors ligne — backend inaccessible"
            aria-label="Profile offline"
          >
            <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-stone-800 via-slate-900 to-zinc-950">
              <User className="h-[18px] w-[18px] text-slate-300" />
            </div>
            <span className="absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full border border-stone-900 bg-amber-500" />
          </div>
        ) : isAuthenticated ? (
          <>
            <button
              ref={buttonRef}
              type="button"
              title={
                userData?.discord?.displayName ||
                userData?.discord?.username ||
                "Account"
              }
              aria-label="Account menu"
              aria-expanded={isProfileOpen}
              aria-haspopup="menu"
              onClick={toggleProfileMenu}
              className={`relative flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full border shadow-lg shadow-gray-900/40 transition-all duration-300 ease-out hover:border-stone-600/50 hover:shadow-emerald-900/20 focus:outline-none focus-visible:ring-2 focus-visible:ring-white/25 ${
                isProfileOpen
                  ? "border-white/25 ring-2 ring-white/25 ring-offset-2 ring-offset-stone-900/50"
                  : "border-stone-700/30"
              }`}
            >
              {userData?.discord?.avatarUrl ? (
                <img
                  src={userData.discord.avatarUrl || "/placeholder.svg"}
                  alt=""
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-stone-800 via-slate-900 to-zinc-950">
                  <User className="h-[18px] w-[18px] text-slate-300" />
                </div>
              )}
            </button>

            {typeof document !== "undefined" &&
              createPortal(
                <AnimatePresence
                  onExitComplete={() => {
                    setMenuBox(null);
                  }}
                >
                  {isProfileOpen && menuBox && (
                    <motion.div
                      ref={dropdownRef}
                      key="profile-menu"
                      role="menu"
                      initial={{
                        opacity: 0,
                        x: -10,
                        scale: 0.97,
                        backgroundColor: "rgba(28, 27, 26, 0.06)",
                      }}
                      animate={{
                        opacity: 1,
                        x: 0,
                        scale: 1,
                        backgroundColor: "rgba(28, 27, 26, 0.94)",
                      }}
                      exit={{
                        opacity: 0,
                        x: -8,
                        scale: 0.98,
                        backgroundColor: "rgba(28, 27, 26, 0.05)",
                        transition: { duration: 0.18, ease: [0.4, 0, 0.2, 1] },
                      }}
                      transition={{
                        opacity: { duration: 0.22, ease: [0.22, 1, 0.36, 1] },
                        x: { type: "spring", stiffness: 520, damping: 34 },
                        scale: { type: "spring", stiffness: 520, damping: 34 },
                        backgroundColor: {
                          duration: 0.42,
                          ease: [0.22, 1, 0.36, 1],
                        },
                      }}
                      style={{
                        position: "fixed",
                        left: menuBox.left,
                        bottom: menuBox.bottom,
                        width: 224,
                        zIndex: 99999,
                        backdropFilter: "blur(20px)",
                        WebkitBackdropFilter: "blur(20px)",
                        boxShadow:
                          "0 24px 50px -12px rgba(0, 0, 0, 0.55), 0 0 0 1px rgba(255, 255, 255, 0.06) inset",
                      }}
                      className="overflow-hidden rounded-xl border border-white/[0.08]"
                    >
                  <div className="border-b border-white/[0.06] bg-black/15 p-4">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-full overflow-hidden border-2 border-stone-600/50 shadow-lg">
                        {userData?.discord?.avatarUrl ? (
                          <img
                            src={
                              userData.discord.avatarUrl || "/placeholder.svg"
                            }
                            alt="User Avatar"
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <div className="w-full h-full bg-gradient-to-br from-stone-800 via-slate-900 to-zinc-950 flex items-center justify-center">
                            <User className="w-5 h-5 text-slate-300" />
                          </div>
                        )}
                      </div>
                      <div>
                        <div className="text-sm font-medium text-slate-200">
                          {userData?.discord?.displayName ||
                            userData?.discord?.username ||
                            "User"}
                        </div>
                        <div className="text-xs text-slate-400 mt-0.5">
                          Level {userData?.profile?.athena?.season?.level || 0}
                        </div>
                        {showUltimateBadge && (
                          <div
                            className={`mt-2 inline-flex items-center rounded-md px-2 py-0.5 text-[11px] font-medium tracking-wide text-white ${roleBadgeClass}`}
                            style={{ boxShadow: "none", filter: "none" }}
                          >
                            {roleBadgeLabel}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="py-2 text-xs text-slate-400 border-b border-stone-700/30">
                    <div
                      className="pl-4 truncate text-ellipsis overflow-hidden flex items-start gap-2"
                      title={userData?.id ? String(userData.id) : ""}
                    >
                      <Clock className="mt-0.5 h-3.5 w-3.5 text-slate-500" />
                      <span className="text-left">
                        Account ID:{" "}
                        {userData?.id
                          ? String(userData.id).substring(0, 12)
                          : "..."}
                        ...
                      </span>
                    </div>
                  </div>
                  <div className="text-xs text-slate-400 border-b border-stone-700/30">
                    <div className="p-1 text-xs text-slate-400 border-b border-stone-700/30">
                      <motion.button
                        whileHover={{
                          transition: { duration: 0.2 },
                        }}
                        onClick={() => {
                          setIsProfileOpen(false);
                          onTabChange("vbucks");
                        }}
                        className="w-full flex items-center hover:bg-white/5 gap-2 px-3 py-2.5 text-sm text-stone-400 rounded-md transition-colors duration-200 cursor-pointer focus:outline-none focus:ring-2 focus:ring-stone-500/30 focus:bg-stone-900/10"
                      >
                        <Gem className="w-4 h-4" />
                        <span>Claim V-Buck's</span>
                      </motion.button>
                    </div>
                    <div className="p-1">
                      <motion.button
                        whileHover={{
                          transition: { duration: 0.2 },
                        }}
                        onClick={() => {
                          setIsProfileOpen(false);
                          onTabChange("settings");
                        }}
                        className="w-full flex items-center hover:bg-white/5 gap-2 px-3 py-2.5 text-sm text-stone-400 rounded-md transition-colors duration-200 cursor-pointer focus:outline-none focus:ring-2 focus:ring-stone-500/30 focus:bg-stone-900/10"
                      >
                        <Settings className="w-4 h-4" />
                        <span>Settings</span>
                      </motion.button>
                    </div>
                  </div>
                  <div className="p-1">
                    <motion.button
                      whileHover={{
                        backgroundColor: "rgba(239, 68, 68, 0.15)",
                        transition: { duration: 0.2 },
                      }}
                      onClick={handleLogout}
                      className="w-full flex items-center gap-2 px-3 py-2.5 text-sm text-red-400 rounded-md transition-colors duration-200 cursor-pointer focus:outline-none focus:ring-2 focus:ring-red-500/30 focus:bg-red-900/20"
                    >
                      <LogOut className="w-4 h-4" />
                      <span>Logout</span>
                    </motion.button>
                  </div>
                </motion.div>
                  )}
                </AnimatePresence>,
                document.body
              )}
          </>
        ) : (
          <div
            className="flex h-10 w-10 items-center justify-center rounded-full border border-gray-700/40 bg-stone-800/20 opacity-60"
            title="Not signed in"
            aria-label="Not signed in"
          >
            <User className="h-4 w-4 text-gray-500" />
          </div>
        )}
      </div>
    </div>
  );
}
