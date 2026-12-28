import { cva } from "class-variance-authority";

export const buttonVariants = cva("inline-flex min-h-11 items-center justify-center rounded-md px-4 py-2 text-sm font-semibold transition-colors disabled:pointer-events-none disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2", {
  variants: { variant: { default: "bg-primary text-primary-foreground hover:bg-primary/90", outline: "border border-border bg-background text-foreground hover:bg-muted" } },
  defaultVariants: { variant: "default" },
});
