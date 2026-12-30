import { Slot } from "@radix-ui/react-slot";
import { cn } from "../../lib/utils.js";
import { buttonVariants } from "./button-variants.js";

// shadcn/ui composition pattern.
export function Button({ asChild = false, className, variant, ...props }) {
  const Component = asChild ? Slot : "button";
  return <Component className={cn(buttonVariants({ variant }), className)} {...props} />;
}
