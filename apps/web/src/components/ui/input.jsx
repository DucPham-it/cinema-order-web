import { cn } from "../../lib/utils.js";

export function Input({ className, ...props }) {
  return (
    <input
      className={cn(
        "cinema-input flex min-h-11 w-full rounded-lg border border-[#7A7E8F] bg-[#2D2E35] px-3.5 py-2.5 text-base text-[#F8FAFC] placeholder:text-[#9CA3B5] transition-colors duration-150 hover:border-[#9CA3B5] focus:border-[#1EB7E8] disabled:opacity-50",
        className,
      )}
      {...props}
    />
  );
}
