import * as React from "react";
import { cn } from "@/lib/utils";

type ButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "default" | "outline" | "secondary" };
export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(({ className, variant = "default", ...props }, ref) => {
  const variants = {
    default: "bg-slate-950 text-white hover:bg-slate-800",
    outline: "border border-slate-300 bg-white text-slate-950 hover:bg-slate-100",
    secondary: "bg-slate-100 text-slate-950 hover:bg-slate-200",
  };
  return <button ref={ref} className={cn("inline-flex items-center justify-center whitespace-nowrap px-4 py-2 text-sm font-medium transition disabled:pointer-events-none disabled:opacity-50", variants[variant], className)} {...props} />;
});
Button.displayName = "Button";
