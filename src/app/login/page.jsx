"use client";

import { LoginForm } from "@/components/login-form";
import { Particles } from "@/components/ui/particles";
import { BlurFade } from "@/components/ui/blur-fade";
import { LayoutTextFlip } from "@/components/ui/layout-text-flip";
import { motion } from "motion/react";

export default function LoginPage() {
  return (
    <div className="relative flex min-h-screen items-center justify-center bg-background p-4 overflow-hidden">
      {/* Particles Background Animation */}
      <Particles
        className="absolute inset-0"
        quantity={80}
        ease={80}
        color="#000000"
        size={0.5}
      />

      <div className="relative z-10 w-full max-w-7xl mx-auto grid lg:grid-cols-2 gap-8 lg:gap-12 items-center px-4 lg:px-8">
        {/* Left Side - Login Form */}
        <BlurFade delay={0.1} direction="up">
          <div className="flex justify-center lg:justify-start">
            <div className="w-full max-w-md">
              <LoginForm />
            </div>
          </div>
        </BlurFade>

        {/* Right Side - Text Effect */}
        <BlurFade delay={0.3} direction="up">
          <div className="flex flex-col items-center lg:items-start justify-center lg:justify-center gap-6 h-full">
            <motion.div className="relative flex flex-col items-center lg:items-start justify-center gap-0">
              <div className="text-5xl sm:text-6xl lg:text-7xl font-bold text-foreground leading-tight">
                <div className="h-[1.2em] scale-175 hidden md:flex items-center justify-center">
                  <LayoutTextFlip
                    text="Problems? "
                    words={[
                      "Ask it.",
                      "Fix it.",
                      "TickIT"
                    ]}
                    className="text-5xl sm:text-6xl lg:text-7xl font-bold text-primary"
                  />
                  
                </div>
                <p className="mt-6 text-center lg:text-left text-base lg:text-lg text-muted-foreground max-w-xl mx-auto lg:mx-0 leading-relaxed">
              Consolidate tickets from GLPI, Solman, and email into one
              intelligent platform. Automated classification, smart routing, and
              AI-powered self-service for faster resolution.
            </p>  
              </div>
            </motion.div>
            
          </div>
        </BlurFade>
      </div>
    </div>
  );
}
