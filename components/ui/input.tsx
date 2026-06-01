import * as React from "react";
import { cn } from "@/lib/utils";

export const Input = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(({ className, ...props }, ref) => (
  <input ref={ref} className={cn("flex h-10 w-full border border-slate-300 bg-white px-3 py-2 text-sm text-slate-950 outline-none ring-offset-white placeholder:text-slate-500 focus:ring-2 focus:ring-slate-400", className)} {...props} />
));
Input.displayName = "Input";
