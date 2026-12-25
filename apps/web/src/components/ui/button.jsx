import { Slot } from "@radix-ui/react-slot";
import { cva } from "class-variance-authority";
import { cn } from "../../lib/utils.js";

// Classic theater button variants derived from docs/design/prototype.html & docs/design/ui.md.
const variants = cva(
  "cinema-btn inline-flex min-h-11 items-center justify-center gap-2 rounded-[6px] px-5 py-2.5 text-sm font-bold tracking-[0.01em] transition-all duration-150 cursor-pointer disabled:pointer-events-none disabled:opacity-50 focus-visible:outline-3 focus-visible:outline-offset-3 focus-visible:outline-[#EFB63F]",
  {
    variants: {
      variant: {
        default:
          "bg-[#A52C20] text-white border border-[#A52C20] shadow-[0_3px_0_rgba(112,32,23,0.25)] hover:bg-[#8E251B] hover:border-[#8E251B] hover:-translate-y-px active:translate-y-0",
        gold:
          "bg-[#EFB63F] text-[#212156] border border-[#EFB63F] hover:bg-[#E5AA30] hover:border-[#E5AA30] hover:-translate-y-px active:translate-y-0",
        dark:
          "bg-[#212156] text-[#F9EFE5] border border-[#212156] hover:bg-[#191944] hover:border-[#191944] hover:-translate-y-px active:translate-y-0",
        outline:
          "border border-[#A52C20] bg-transparent text-[#A52C20] hover:bg-[#F3E5D7] hover:text-[#8E251B] active:bg-[#EBD7C4]",
        ghost:
          "border border-[#DED1C5] bg-transparent text-[#24213D] hover:bg-[#F3E5D7] hover:border-[#C9B7A6]",
      },
    },
    defaultVariants: { variant: "default" },
  },
);

export function Button({ asChild = false, className, variant, ...props }) {
  const Component = asChild ? Slot : "button";
  return <Component className={cn(variants({ variant }), className)} {...props} />;
}
