import { Routes, Route, useNavigate } from "react-router-dom";
import { useLocation } from "react-router-dom";
import Background from "../background";
import Sidebar from "./sidebar";
import HomePage from "../pages/HomePage";
import PlaceholderPage from "../pages/PlaceholderPage";
import Frame from "../frame";
import AuthPage from "../pages/auth/AuthPage";
import ErrorManager from "../components/managers/ErrorManager";
import LibraryPage from "../pages/LibraryPage";
import { useEffect, useState, useRef, useMemo } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { useUserStore } from "../../store/user";
import { ShopView } from "../pages/ShopPage";
import SettingsPage from "../pages/SettingsPage";
import VbucksClaimPage from "../pages/VbucksClaimPage";
import UpdaterPage from "../pages/updater/UpdaterPage";
import { LeaderboardPage } from "../pages/LeaderboardPage";
import FriendsPage from "../pages/FriendsPage";
import { initRuntimeConfig } from "../../lib/runtimeConfig";

const pageTransition = {
  initial: { opacity: 0, y: 18, scale: 0.992, filter: "blur(10px)" },
  animate: { opacity: 1, y: 0, scale: 1, filter: "blur(0px)" },
  exit: { opacity: 0, y: -14, scale: 0.994, filter: "blur(8px)" },
};

function AnimatedPage({ children, pageKey }: { children: React.ReactNode; pageKey: string }) {
  return (
    <AnimatePresence mode="wait">
      <motion.div
        key={pageKey}
        variants={pageTransition}
        initial="initial"
        animate="animate"
        exit="exit"
        transition={{
          duration: 0.55,
          ease: [0.22, 1, 0.36, 1],
          filter: { duration: 0.45, ease: [0.22, 1, 0.36, 1] },
        }}
        className="h-full w-full"
      >
        {children}
      </motion.div>
    </AnimatePresence>
  );
}

function AuthenticatedLayout() {
  const [activeTab, setActiveTab] = useState("home");

  const tabContent = useMemo(() => {
    switch (activeTab) {
      case "home":
        return <HomePage setView={setActiveTab} />;
      case "library":
        return <LibraryPage />;
      case "shop":
        return <ShopView />;
      case "settings":
        return <SettingsPage />;
      case "vbucks":
        return <VbucksClaimPage />;
      case "leaderboard":
        return <LeaderboardPage />;
      case "friends":
        return <FriendsPage />;
      default:
        return <PlaceholderPage title={activeTab} />;
    }
  }, [activeTab]);

  return (
    <>
      <Sidebar activeTab={activeTab} onTabChange={setActiveTab} />
      <div className="flex flex-col flex-1">
        <div className="pb-2">
          <Frame />
        </div>
        <div className="flex-1 overflow-auto p-4">
          <AnimatedPage pageKey={`tab-${activeTab}`}>{tabContent}</AnimatedPage>
        </div>
      </div>
    </>
  );
}

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const sessionValid = useUserStore((s) => s.hasValidSession().valid);
  const navigate = useNavigate();

  useEffect(() => {
    if (!sessionValid) {
      navigate("/login", { replace: true });
    }
  }, [sessionValid, navigate]);

  if (!sessionValid) {
    return null;
  }

  return <>{children}</>;
}

export default function App() {
  const navigate = useNavigate();
  const location = useLocation();
  const navigateRef = useRef(navigate);
  navigateRef.current = navigate;
  const [appState, setAppState] = useState<"loading" | "update" | "ready">(
    "loading"
  );
  const initializationComplete = useRef(false);

  useEffect(() => {
    if (initializationComplete.current) return;

    const initializeApp = async () => {
      try {
        await initRuntimeConfig();
      } catch (error) {
        console.error("Initialization error:", error);
      } finally {
        initializationComplete.current = true;
        setAppState("ready");
        navigateRef.current("/", { replace: true });
      }
    };

    initializeApp();
  }, []);

  if (appState === "loading") {
    return (
      <Background>
        <div className="flex h-screen w-screen items-center justify-center text-neutral-400">
          Loading Zeva...
        </div>
      </Background>
    );
  }

  return (
    <Background>
      <ErrorManager>
        <div className="flex h-screen w-screen overflow-hidden">
          <AnimatePresence mode="wait">
            <motion.div
              key={location.pathname}
              variants={pageTransition}
              initial="initial"
              animate="animate"
              exit="exit"
              transition={{
                duration: 0.5,
                ease: [0.22, 1, 0.36, 1],
                filter: { duration: 0.4, ease: [0.22, 1, 0.36, 1] },
              }}
              className="flex h-full w-full"
            >
              <Routes location={location}>
                <Route
                  path="/login"
                  element={
                    <div className="flex flex-col flex-1">
                      <Frame />
                      <AuthPage />
                    </div>
                  }
                />
                <Route
                  path="/updater"
                  element={<UpdaterPage />}
                />
                <Route
                  path="/*"
                  element={
                    <ProtectedRoute>
                      <AuthenticatedLayout />
                    </ProtectedRoute>
                  }
                />
              </Routes>
            </motion.div>
          </AnimatePresence>
        </div>
      </ErrorManager>
    </Background>
  );
}
