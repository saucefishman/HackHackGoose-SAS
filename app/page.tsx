"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import GooseSVG from "@/components/GooseSVG";
import GooseButton from "@/components/GooseButton";

export default function Home() {
  return (
    <main className="min-h-screen flex flex-col items-center justify-between overflow-hidden relative">
      {/* Sky */}
      <div className="absolute inset-0 bg-gradient-to-b from-goose-blue via-[#c8eafc] to-goose-green" />

      {/* Clouds */}
      <div className="absolute top-12 left-8 w-24 h-10 bg-white rounded-full opacity-80 blur-sm" />
      <div className="absolute top-8 left-16 w-16 h-8 bg-white rounded-full opacity-70 blur-sm" />
      <div className="absolute top-16 right-12 w-32 h-10 bg-white rounded-full opacity-75 blur-sm" />
      <div className="absolute top-10 right-24 w-20 h-8 bg-white rounded-full opacity-65 blur-sm" />

      {/* Content */}
      <div className="relative z-10 flex flex-col items-center justify-center flex-1 px-6 text-center gap-6">
        {/* Bouncing goose */}
        <motion.div
          animate={{ y: [0, -14, 0] }}
          transition={{ duration: 2, repeat: Infinity, ease: "easeInOut" }}
        >
          <GooseSVG size={160} />
        </motion.div>

        {/* Title */}
        <motion.h1
          initial={{ opacity: 0, scale: 0.8 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 0.2, type: "spring", stiffness: 200 }}
          className="text-6xl md:text-7xl font-bold text-goose-yellow drop-shadow-[2px_2px_0px_#2c2c1e]"
        >
          MakeMeAGoose
        </motion.h1>

        {/* Subtitle */}
        <motion.p
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.4 }}
          className="text-xl md:text-2xl text-white font-medium drop-shadow-[1px_1px_0px_#2c2c1e]"
        >
          Find your flock. One honk at a time. 🪿
        </motion.p>

        {/* CTA */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.6 }}
        >
          <GooseButton size="lg" asChild>
            <Link href="/login">Get Started →</Link>
          </GooseButton>
        </motion.div>
      </div>

      {/* Grass strip */}
      <div className="relative z-10 w-full">
        <svg viewBox="0 0 400 40" className="w-full" preserveAspectRatio="none" height="40">
          <path
            d="M0 40 Q20 10 40 30 Q60 10 80 28 Q100 8 120 26 Q140 6 160 28 Q180 10 200 26 Q220 6 240 28 Q260 10 280 26 Q300 8 320 28 Q340 10 360 26 Q380 8 400 26 L400 40 Z"
            fill="#5c8a3c"
          />
        </svg>
        <div className="bg-goose-green w-full py-4 text-center text-sm text-white font-medium">
          No actual geese were harmed 🪿 &nbsp;|&nbsp; All honks are 100% genuine
        </div>
      </div>
    </main>
  );
}
