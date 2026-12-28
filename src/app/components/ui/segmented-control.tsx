import { cn } from "../../utils";

export type SegmentedOption<T extends string> = {
  value: T;
  label: string;
};

export type SegmentedControlProps<T extends string> = {
  value: T;
  onChange: (next: T) => void;
  options: SegmentedOption<T>[];
  className?: string;
  "aria-label": string;
};

export function SegmentedControl<T extends string>({
  value,
  onChange,
  options,
  className,
  "aria-label": ariaLabel,
}: SegmentedControlProps<T>) {
  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className={cn(
        "inline-flex p-0.5 rounded-full bg-stone-950/55 border border-stone-700/45 backdrop-blur-md shadow-[inset_0_1px_0_rgba(255,255,255,0.04)]",
        className
      )}
    >
      {options.map((opt) => {
        const selected = value === opt.value;
        return (
          <button
            key={opt.value}
            type="button"
            role="tab"
            aria-selected={selected}
            tabIndex={selected ? 0 : -1}
            onClick={() => onChange(opt.value)}
            className={cn(
              "font-sans px-3.5 py-1.5 rounded-full text-[12px] font-medium tracking-wide transition-colors duration-200 cursor-pointer",
              selected
                ? "bg-[#45403c]/90 text-white shadow-sm"
                : "text-zinc-500 hover:text-zinc-300"
            )}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}
