"use client";
import * as React from "react";
import { cn } from "@/lib/utils";

type TabsContextValue = { value: string; onValueChange: (value: string) => void };
const TabsContext = React.createContext<TabsContextValue | null>(null);

export function Tabs({ value, onValueChange, children }: { value: string; onValueChange: (value: string) => void; children: React.ReactNode }) {
  return <TabsContext.Provider value={{ value, onValueChange }}>{children}</TabsContext.Provider>;
}
export function TabsList({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("inline-flex h-10 items-center justify-center bg-slate-100 p-1", className)} {...props} />;
}
export function TabsTrigger({ value, className, children }: { value: string; className?: string; children: React.ReactNode }) {
  const ctx = React.useContext(TabsContext);
  const active = ctx?.value === value;
  return <button type="button" onClick={() => ctx?.onValueChange(value)} className={cn("inline-flex items-center justify-center px-3 py-1.5 text-sm font-medium transition", active ? "bg-white text-slate-950 shadow-sm" : "text-slate-600", className)}>{children}</button>;
}
