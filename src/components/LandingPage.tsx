"use client";

import { motion } from "framer-motion";
import { Button } from "@/components/ui/Button";
import { Play, Sparkles, Wand2 } from "lucide-react";

interface LandingPageProps {
  onStart: () => void;
}

export function LandingPage({ onStart }: LandingPageProps) {
  return (
    <div className="relative min-h-screen flex flex-col items-center justify-center overflow-hidden bg-white">
      {/* Animated Background Blobs */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden">
        <motion.div
          animate={{
            x: [0, 100, 0],
            y: [0, 50, 0],
            scale: [1, 1.2, 1],
          }}
          transition={{
            duration: 20,
            repeat: Infinity,
            ease: "easeInOut",
          }}
          className="absolute -top-[10%] -left-[10%] w-[40%] h-[40%] bg-brand-purple/5 blur-[120px] rounded-full"
        />
        <motion.div
          animate={{
            x: [0, -80, 0],
            y: [0, -60, 0],
            scale: [1, 1.3, 1],
          }}
          transition={{
            duration: 25,
            repeat: Infinity,
            ease: "easeInOut",
          }}
          className="absolute -bottom-[10%] -right-[10%] w-[50%] h-[50%] bg-brand-pink/5 blur-[120px] rounded-full"
        />
        <motion.div
          animate={{
            x: [0, 40, 0],
            y: [0, -30, 0],
            scale: [1, 1.1, 1],
          }}
          transition={{
            duration: 18,
            repeat: Infinity,
            ease: "easeInOut",
          }}
          className="absolute top-[20%] right-[10%] w-[30%] h-[30%] bg-brand-blue/5 blur-[100px] rounded-full"
        />
      </div>

      <div className="relative z-10 max-w-5xl mx-auto px-6 text-center">
        {/* Logo Section */}
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="flex items-center justify-center gap-2 mb-12"
        >
          <div className="w-12 h-12 bg-gradient-brand rounded-2xl flex items-center justify-center shadow-xl rotate-12">
            <Play className="w-6 h-6 text-white fill-white ml-1" />
          </div>
          <span className="text-3xl font-black tracking-tight text-slate-900">Scrolla</span>
        </motion.div>

        {/* Hero Content */}
        <motion.h1
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.2 }}
          className="text-6xl md:text-8xl font-black text-slate-900 mb-8 tracking-tight leading-[0.9]"
        >
          Turn your words into <br />
          <span className="gradient-text">cinematic ads</span>
        </motion.h1>

        <motion.p
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.3 }}
          className="text-xl md:text-2xl text-slate-500 mb-12 max-w-2xl mx-auto font-medium"
        >
          Generate high-energy kinetic typography videos for Reels and TikTok in seconds. powered by AI.
        </motion.p>

        <motion.div
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.5, delay: 0.4 }}
          className="flex items-center justify-center gap-4"
        >
          <Button onClick={onStart} size="lg" className="flex items-center gap-3">
            <Wand2 className="w-5 h-5" />
            Create Your Ad Free
          </Button>
        </motion.div>

        {/* Floating Badges */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 1, duration: 1 }}
          className="mt-20 flex flex-wrap justify-center gap-8 opacity-40 grayscale"
        >
          <div className="flex items-center gap-2 font-bold text-slate-400">
            <Sparkles className="w-5 h-5" /> AI ENHANCED
          </div>
          <div className="flex items-center gap-2 font-bold text-slate-400">
            <Play className="w-5 h-5" /> REMOTION READY
          </div>
        </motion.div>
      </div>
    </div>
  );
}
