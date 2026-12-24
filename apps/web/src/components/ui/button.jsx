import { Slot } from "@radix-ui/react-slot";
import { cva } from "class-variance-authority";
import { cn } from "../../lib/utils.js";

// Cinema City design system button variants (Crimson primary, Cyan secondary, subtle dark outline).
const variants = cva(
  "cinema-btn inline-flex min-h-11 items-center justify-center gap-2 rounded-lg px-5 py-2.5 text-sm font-semibold tracking-wide transition-all duration-150 cursor-pointer disabled:pointer-events-none disabled:opacity-45 focus-visible:outline-3 focus-visible:outline-offset-3 focus-visible:outline-[#1EB7E8]",
  {
    variants: {
      variant: {
        default:
          "bg-[#D61E40] text-white border border-[#D61E40] shadow-[0_6px_20px_-6px_rgba(223,33,68,0.55)] hover:bg-[#C21A39] hover:border-[#C21A39] active:bg-[#A71631]",
        outline:
          "border border-[#4B4E5C] bg-[#232327] text-[#F8FAFC] hover:border-[#1EB7E8] hover:bg-[#2B2C33] hover:text-white active:bg-[#1E1F25]",
        cyan:
          "border border-[#1EB7E8] bg-[#1EB7E8]/10 text-[#66D8FA] hover:bg-[#1EB7E8]/20 hover:text-white active:bg-[#1892BA]/30",
        ghost:
          "border border-transparent bg-transparent text-[#D6D8E0] hover:bg-white/8 hover:text-white",
      },
    },
    defaultVariants: { variant: "default" },
  },
);

export function Button({ asChild = false, className, variant, ...props }) {
  const Component = asChild ? Slot : "button";
  return <Component className={cn(variants({ variant }), className)} {...props} />;
}
