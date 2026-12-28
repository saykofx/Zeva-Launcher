import { AnimatedToggle } from "./AnimatedToggle";
import { Loader2 } from "lucide-react";

interface SettingItemProps {
  setting: {
    key: string;
    title: string;
    description: string;
    checked: boolean;
  };
  onToggle: (key: string, checked: boolean) => void;
  disabled?: boolean;
}

export function SettingItem({
  setting,
  onToggle,
  disabled = false,
}: SettingItemProps) {
  const toggle = () => {
    if (disabled) return;
    onToggle(setting.key, !setting.checked);
  };

  return (
    <button
      type="button"
      disabled={disabled}
      data-setting={setting.key}
      onClick={toggle}
      className={`relative flex w-full items-center justify-between gap-4 rounded-lg border p-4 text-left transition-colors outline-none focus-visible:ring-2 focus-visible:ring-white/20 focus-visible:ring-offset-2 focus-visible:ring-offset-transparent disabled:cursor-not-allowed disabled:opacity-60 ${
        setting.checked
          ? "border-emerald-500/35 bg-emerald-950/15"
          : "border-white/[0.08] bg-black/25 hover:border-white/[0.12] hover:bg-black/35"
      } `}
    >
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`font-medium ${
              setting.checked ? "text-stone-100" : "text-stone-200"
            }`}
          >
            {setting.title}
          </span>
          {setting.checked && (
            <span className="rounded border border-emerald-500/30 bg-emerald-500/10 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-emerald-400/90">
              On
            </span>
          )}
        </div>
        <p className="mt-1 text-sm leading-snug text-stone-500">
          {setting.description}
        </p>
      </div>

      <span
        className="shrink-0"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={(e) => e.stopPropagation()}
      >
        {disabled ? (
          <span className="flex h-8 w-16 items-center justify-center">
            <Loader2 className="h-4 w-4 animate-spin text-stone-500" />
          </span>
        ) : (
          <AnimatedToggle
            checked={setting.checked}
            onCheckedChange={(checked) => onToggle(setting.key, checked)}
          />
        )}
      </span>
    </button>
  );
}
