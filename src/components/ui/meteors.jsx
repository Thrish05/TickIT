"use client";

import React, { useEffect, useState } from "react";

import { cn } from "@/lib/utils";

export const Meteors = ({
  number = 20,
  minDelay = 0.2,
  maxDelay = 1.2,
  minDuration = 2,
  maxDuration = 10,
  angle = 215,
  className,
}) => {
  const [meteorStyles, setMeteorStyles] = useState([]);

  useEffect(() => {
    const styles = [...new Array(number)].map(() => ({
      "--angle": -angle + "deg",
      top: "-5%",
      left: `calc(0% + ${Math.floor(
        Math.random() *
          (typeof window !== "undefined" ? window.innerWidth : 1920)
      )}px)`,
      animationDelay: Math.random() * (maxDelay - minDelay) + minDelay + "s",
      animationDuration:
        Math.floor(Math.random() * (maxDuration - minDuration) + minDuration) +
        "s",
    }));
    setMeteorStyles(styles);
  }, [number, minDelay, maxDelay, minDuration, maxDuration, angle]);

  return (
    <>
      {[...meteorStyles].map((style, idx) => (
        // Meteor Head
        <span
          key={idx}
          style={{
            ...style,
            "--meteor-distance": "1200px",
            "--meteor-distance-x": "600px",
            "--duration": style.animationDuration,
          }}
          className={cn(
            "animate-meteor pointer-events-none absolute size-1 rotate-[var(--angle)] rounded-full bg-blue-400 shadow-[0_0_0_1px_#60a5fa40]",
            className
          )}
        >
          {/* Meteor Tail */}
          <div className="pointer-events-none absolute top-1/2 -z-10 h-px w-[100px] -translate-y-1/2 bg-gradient-to-r from-blue-400 via-blue-300 to-transparent" />
        </span>
      ))}
    </>
  );
};
