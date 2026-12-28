import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "../../utils";

const tintedButtonVariants = cva(
  "font-sans inline-flex items-center justify-center gap-2 font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/20 focus-visible:ring-offset-0 disabled:pointer-events-none disabled:opacity-40 [&_svg]:shrink-0",
  {
    variants: {
      tone: {
        neutral:
          "bg-white/[0.06] hover:bg-white/[0.1] border border-white/[0.1] text-zinc-300 hover:text-white backdrop-blur-sm",
        surface:
          "bg-white/[0.06] hover:bg-white/[0.11] border border-white/[0.1] text-white/95 backdrop-blur-sm",
        accentSoft:
          "bg-blue-600/15 hover:bg-blue-600/25 border border-blue-500/30 text-blue-200 backdrop-blur-sm",
        accentSolid:
          "bg-blue-600 hover:bg-blue-500 border border-blue-500/40 text-white shadow-none",
        accentHold:
          "bg-zinc-800 border border-zinc-700/80 text-zinc-500 cursor-not-allowed",
        risk: "bg-red-600/20 hover:bg-red-600/30 border border-red-500/35 text-red-300",
        solidNeutral:
          "bg-zinc-800 hover:bg-zinc-700 border border-transparent text-zinc-200",
        solidMuted:
          "bg-zinc-700 hover:bg-zinc-600 border border-transparent text-white",
        solidAccent:
          "bg-blue-600 hover:bg-blue-500 border border-transparent text-white disabled:hover:bg-blue-600",
      },
      shape: {
        pill: "rounded-full",
        square: "rounded-md",
      },
      size: {
        sm: "min-h-9 px-4 text-[12px] gap-1.5 [&_svg]:size-[15px]",
        md: "min-h-10 px-5 text-[12px] gap-2 [&_svg]:size-4",
        lg: "min-h-11 min-w-[10rem] px-10 text-[13px] font-semibold tracking-[0.05em] uppercase gap-2.5 [&_svg]:size-4",
      },
    },
    defaultVariants: {
      tone: "surface",
      shape: "pill",
      size: "sm",
    },
  }
);

export type TintedButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement> &
  VariantProps<typeof tintedButtonVariants>;

const TintedButton = React.forwardRef<HTMLButtonElement, TintedButtonProps>(
  ({ className, tone, shape, size, type = "button", ...props }, ref) => {
    return (
      <button
        ref={ref}
        type={type}
        className={cn(tintedButtonVariants({ tone, shape, size, className }))}
        {...props}
      />
    );
  }
);
TintedButton.displayName = "TintedButton";

export { TintedButton, tintedButtonVariants };
