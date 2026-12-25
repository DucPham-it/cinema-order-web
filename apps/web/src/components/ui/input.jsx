import { cn } from "../../lib/utils.js";

export function Input({ className, ...props }) {
  return (
    <input
      className={cn(
        "cinema-input flex min-h-11 w-full rounded-[6px] border border-[#7A6F67] bg-[#FFFAF5] px-3.5 py-2.5 text-base text-[#24213D] placeholder:text-[#716B75] transition-colors duration-150 hover:border-[#212156] focus:border-[#212156] disabled:opacity-60",
        className,
      )}
      {...props}
    />
  );
}
