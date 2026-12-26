import { cn } from "../../lib/utils.js";
export function Input({ className, ...props }) {
  return <input className={cn("flex min-h-11 w-full rounded-md border border-border bg-background px-3 py-2 text-base text-foreground disabled:opacity-50", className)} {...props} />;
}
