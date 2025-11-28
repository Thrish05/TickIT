"use client";

import React from "react";
import { cn } from "@/lib/utils";

export function TextHighlight({
  children,
  className,
  highlightColor = "bg-blue-500/20",
  textColor = "text-blue-300",
}) {
  return (
    <span
      className={cn(
        "relative inline-block px-1.5 py-0.5 rounded-md",
        highlightColor,
        textColor,
        "font-medium",
        className
      )}
    >
      {children}
    </span>
  );
}
