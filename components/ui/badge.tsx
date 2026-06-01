import * as React from "react";
import { cn } from "@/lib/utils";

type BadgeProps = React.HTMLAttributes<HTMLDivElement> & { variant?: "default" | "secondary" };
export function Badge({ className, variant = "default", ...props }: BadgeProps) {
  const variants = { default: "bg-slate-950 text-white", secondary: "bg-slate-100 text-slate-950" };
  return <div className={cn("inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold", variants[variant], className)} {...props} />;
}
