"use client";

import { motion } from "framer-motion";
import { Particles } from "./particles";
import { cn } from "@/lib/utils";

export function LoginCover({ className, children, ...props }) {
  return (
    <div
      className={cn("relative h-full w-full overflow-hidden", className)}
      {...props}
    >
      {/* Black Background with Subtle Gradient */}
      <div className="absolute inset-0 bg-black">
        {/* Grid Pattern */}
        <div
          className="absolute inset-0 opacity-10"
          style={{
            backgroundImage: `
              linear-gradient(rgba(255, 255, 255, 0.1) 1px, transparent 1px),
              linear-gradient(90deg, rgba(255, 255, 255, 0.1) 1px, transparent 1px)
            `,
            backgroundSize: "50px 50px",
          }}
        />
        {/* Subtle gradient overlay for depth */}
        <div className="absolute inset-0 bg-gradient-to-br from-gray-900/50 via-black to-gray-900/50" />
      </div>

      {/* Animated Gradient Overlay - Subtle on black */}
      <motion.div
        className="absolute inset-0 opacity-20"
        animate={{
          background: [
            "radial-gradient(circle at 20% 50%, rgba(99, 102, 241, 0.2), transparent 50%)",
            "radial-gradient(circle at 80% 80%, rgba(139, 92, 246, 0.2), transparent 50%)",
            "radial-gradient(circle at 40% 20%, rgba(59, 130, 246, 0.2), transparent 50%)",
            "radial-gradient(circle at 20% 50%, rgba(99, 102, 241, 0.2), transparent 50%)",
          ],
        }}
        transition={{
          duration: 10,
          repeat: Infinity,
          ease: "linear",
        }}
      />

      {/* Particles Effect */}
      <Particles
        className="absolute inset-0"
        quantity={50}
        ease={80}
        color="#ffffff"
        size={0.5}
      />

      {/* Shine Effect */}
      <motion.div
        className="absolute inset-0 opacity-20"
        animate={{
          background: [
            "radial-gradient(600px circle at 0% 0%, rgba(255,255,255,0.15), transparent)",
            "radial-gradient(600px circle at 100% 100%, rgba(255,255,255,0.15), transparent)",
            "radial-gradient(600px circle at 0% 0%, rgba(255,255,255,0.15), transparent)",
          ],
        }}
        transition={{
          duration: 8,
          repeat: Infinity,
          ease: "easeInOut",
        }}
      />

      {/* Content */}
      <div className="relative z-10 flex h-full flex-col justify-between p-10 text-white">
        {children}
      </div>

      {/* Bottom Gradient Fade */}
      <div className="absolute bottom-0 left-0 right-0 h-32 bg-gradient-to-t from-black/80 to-transparent pointer-events-none" />
    </div>
  );
}
