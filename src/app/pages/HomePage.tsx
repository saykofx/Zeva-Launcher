import { useState, useEffect, useCallback } from "react";
import ErrorManager from "../components/managers/ErrorManager";
import { NewsCard } from "./sections/home/news/NewsCard";
import SmallShop from "./sections/home/shop/SmallShop";

export default function HomePage({
  setView,
}: {
  setView: (tab: string) => void;
}) {
  const [visible, setVisible] = useState(false);
  const openLibrary = useCallback(() => setView("library"), [setView]);

  useEffect(() => {
    const timeout = setTimeout(() => setVisible(true), 100);
    return () => clearTimeout(timeout);
  }, []);
  return (
    <ErrorManager>
      <div className="flex w-full min-h-0 gap-4 overflow-hidden">
        <div className="box-border min-w-0 flex-1 space-y-4 overflow-x-hidden pr-4">
          <NewsCard setView={openLibrary} isLoaded={visible} />
          <div className="flex min-w-0 items-start justify-center gap-3">
            <SmallShop className="min-w-0" setView={setView} />
          </div>
        </div>
      </div>
    </ErrorManager>
  );
}
