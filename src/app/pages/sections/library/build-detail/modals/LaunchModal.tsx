import { AnimatePresence, motion } from "framer-motion";
import { CheckCircle, Loader2 } from "lucide-react";
import { createPortal } from "react-dom";
import type { LaunchStatus } from "../types";

interface LaunchModalProps {
  status: LaunchStatus;
  errorMessage?: string;
}

const copy: Record<
  LaunchStatus,
  { title: string; subtitle: string }
> = {
  idle: { title: "", subtitle: "" },
  starting: { title: "Starting game", subtitle: "Warming up the client…" },
  loading: { title: "Loading", subtitle: "Hang tight." },
  success: { title: "In game", subtitle: "Fortnite is running." },
  error: { title: "Couldn’t start", subtitle: "Try again in a moment." },
};

export function LaunchModal({ status, errorMessage }: LaunchModalProps) {
  const { title, subtitle } = copy[status] ?? copy.starting;
  const displaySubtitle =
    status === "error" && errorMessage ? errorMessage : subtitle;

  if (typeof document === "undefined") return null;

  return createPortal(
    <motion.div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/20 backdrop-blur-2xl font-sans"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.22, ease: [0.4, 0, 1, 1] }}
    >
      <motion.div
        className="mx-4 w-full max-w-[19rem] overflow-hidden rounded-md border border-white/[0.14] bg-black/35 px-7 py-9 text-center backdrop-blur-2xl shadow-[0_32px_90px_-28px_rgba(0,0,0,0.75)]"
        initial={{ opacity: 0, y: 44, scale: 0.9, filter: "blur(14px)" }}
        animate={{ opacity: 1, y: 0, scale: 1, filter: "blur(0px)" }}
        exit={{ opacity: 0, y: 22, scale: 0.96, filter: "blur(8px)" }}
        transition={{
          type: "spring",
          damping: 23,
          stiffness: 320,
          mass: 0.72,
        }}
      >
        <div className="mb-6 flex justify-center">
          {status === "success" ? (
            <motion.div
              className="flex h-11 w-11 items-center justify-center rounded-md bg-emerald-600"
              initial={{ scale: 0.6, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{
                type: "spring",
                damping: 14,
                stiffness: 400,
                delay: 0.06,
              }}
            >
              <CheckCircle className="h-6 w-6 text-white" strokeWidth={2.2} />
            </motion.div>
          ) : (
            <motion.div
              initial={{ opacity: 0, rotate: -90 }}
              animate={{ opacity: 1, rotate: 0 }}
              transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
            >
              <Loader2 className="h-9 w-9 animate-spin text-blue-500" strokeWidth={2} />
            </motion.div>
          )}
        </div>

        <AnimatePresence mode="wait">
          <motion.div
            key={status}
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.28, ease: [0.25, 0.1, 0.1, 1] }}
          >
            <h3 className="mb-2 text-[1.05rem] font-semibold tracking-tight text-white">
              {title}
            </h3>
            <p className="text-[13px] leading-relaxed text-zinc-500">
              {displaySubtitle}
            </p>
          </motion.div>
        </AnimatePresence>
      </motion.div>
    </motion.div>
    ,
    document.body
  );
}
