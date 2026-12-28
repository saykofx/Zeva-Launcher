import { motion } from "framer-motion";
import { X, Trash2, Loader2 } from "lucide-react";
import { createPortal } from "react-dom";
import type { BuildData } from "../types";

interface DeleteModalProps {
  buildData: BuildData;
  isDeleting: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}

export function DeleteModal({
  buildData,
  isDeleting,
  onCancel,
  onConfirm,
}: DeleteModalProps) {
  if (typeof document === "undefined") return null;

  return createPortal(
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/20 backdrop-blur-2xl p-4"
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.9 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0, scale: 0.9 }}
        className="w-full max-w-md rounded-xl border border-white/15 bg-black/35 p-6 backdrop-blur-2xl shadow-[0_30px_80px_-28px_rgba(0,0,0,0.75)]"
      >
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-semibold text-white">Delete Build</h3>
          <button
            onClick={onCancel}
            className="cursor-pointer text-gray-400 hover:text-white transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="mb-6">
          <div className="w-12 h-12 mx-auto mb-4 bg-Zeva-error/20 rounded-full flex items-center justify-center">
            <Trash2 className="w-6 h-6 text-Zeva-error" />
          </div>
          <p className="text-gray-300 text-center">
            Are you sure you want to delete{" "}
            <strong className="text-white">{buildData.title}</strong>? This will
            remove all build files ({buildData.size}) and cannot be undone.
          </p>
        </div>

        <div className="flex gap-3">
          <button
            onClick={onCancel}
            disabled={isDeleting}
            className="cursor-pointer flex-1 px-4 py-2 bg-gray-800 hover:bg-gray-700 text-gray-300 hover:text-white rounded-lg transition-colors disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            onClick={onConfirm}
            disabled={isDeleting}
            className="cursor-pointer flex-1 px-4 py-2 bg-Zeva-error hover:bg-Zeva-error/80 text-white rounded-lg transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
          >
            {isDeleting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Deleting...
              </>
            ) : (
              <>
                <Trash2 className="w-4 h-4" />
                Delete
              </>
            )}
          </button>
        </div>
      </motion.div>
    </motion.div>
    ,
    document.body
  );
}
