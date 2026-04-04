"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import GooseSVG from "@/components/GooseSVG";
import GooseButton from "@/components/GooseButton";

/* Fixed star positions to avoid hydration mismatch */
const STARS = [
  { x: 6, y: 8, s: 1.5 }, { x: 18, y: 3, s: 1 }, { x: 31, y: 14, s: 1 },
  { x: 47, y: 6, s: 1.5 }, { x: 62, y: 11, s: 1 }, { x: 78, y: 5, s: 1.5 },
  { x: 89, y: 15, s: 1 }, { x: 93, y: 3, s: 1 }, { x: 12, y: 22, s: 1 },
  { x: 25, y: 31, s: 1.5 }, { x: 71, y: 25, s: 1 }, { x: 84, y: 33, s: 1 },
  { x: 5, y: 45, s: 1 }, { x: 95, y: 48, s: 1.5 }, { x: 38, y: 52, s: 1 },
  { x: 54, y: 44, s: 1 }, { x: 66, y: 58, s: 1.5 }, { x: 82, y: 62, s: 1 },
  { x: 9, y: 67, s: 1 }, { x: 22, y: 74, s: 1.5 }, { x: 43, y: 78, s: 1 },
  { x: 73, y: 72, s: 1 }, { x: 91, y: 77, s: 1.5 }, { x: 16, y: 88, s: 1 },
  { x: 58, y: 85, s: 1 }, { x: 85, y: 91, s: 1.5 },
];

export default function Home() {
  return (
    <main
      className="min-h-screen flex flex-col items-center justify-center overflow-hidden relative"
      style={{ background: "radial-gradient(ellipse at 50% 45%, #0f2418 0%, #080e0a 68%)" }}
    >
      {/* Fixed star field */}
      {STARS.map((star, i) => (
        <motion.div
          key={i}
          className="absolute rounded-full"
          style={{
            left: `${star.x}%`,
            top: `${star.y}%`,
            width: star.s,
            height: star.s,
            background: "#dfa84d",
          }}
          animate={{ opacity: [0.15, 0.45, 0.15] }}
          transition={{ duration: 3 + (i % 5), repeat: Infinity, delay: i * 0.18 }}
        />
      ))}

      {/* Top ornament */}
      <div className="absolute top-8 inset-x-0 flex items-center px-10 gap-4 pointer-events-none">
        <div className="h-px flex-1" style={{ background: "linear-gradient(to right, transparent, rgba(201,146,58,0.3))" }} />
        <span className="text-[10px] tracking-[0.4em] uppercase" style={{ color: "rgba(201,146,58,0.45)" }}>
          Est. MMXXV
        </span>
        <div className="h-px flex-1" style={{ background: "linear-gradient(to left, transparent, rgba(201,146,58,0.3))" }} />
      </div>

      {/* Center content */}
      <div className="relative z-10 flex flex-col items-center gap-7 px-6 text-center">

        {/* Order label */}
        <motion.p
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.15 }}
          className="text-[11px] tracking-[0.5em] uppercase"
          style={{ color: "rgba(201,146,58,0.6)" }}
        >
          The Ornithological Order
        </motion.p>

        {/* Goose with ambient glow */}
        <motion.div
          animate={{ y: [0, -12, 0] }}
          transition={{ duration: 5, repeat: Infinity, ease: "easeInOut" }}
          className="relative"
        >
          <div
            className="absolute inset-0 rounded-full blur-3xl -z-10"
            style={{
              background: "radial-gradient(circle, rgba(201,146,58,0.15) 0%, transparent 70%)",
              transform: "scale(2.2)",
            }}
          />
          <GooseSVG size={150} bodyColor="#f0e2c0" beakColor="#c9923a" />
        </motion.div>

        {/* Title */}
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.25, duration: 0.9, ease: "easeOut" }}
        >
          <h1
            className="font-display italic font-bold leading-none"
            style={{
              fontFamily: "var(--font-playfair), Georgia, serif",
              fontSize: "clamp(3rem, 9vw, 5.5rem)",
              color: "#c9923a",
              textShadow: "0 0 40px rgba(201,146,58,0.25)",
            }}
          >
            MakeMeAGoose
          </h1>
        </motion.div>

        {/* Divider */}
        <motion.div
          initial={{ scaleX: 0 }}
          animate={{ scaleX: 1 }}
          transition={{ delay: 0.45, duration: 0.7, ease: "easeOut" }}
          className="flex items-center gap-3 w-64"
        >
          <div className="h-px flex-1" style={{ background: "rgba(201,146,58,0.4)" }} />
          <div className="w-1 h-1 rounded-full" style={{ background: "#c9923a" }} />
          <div className="h-px flex-1" style={{ background: "rgba(201,146,58,0.4)" }} />
        </motion.div>

        {/* Tagline */}
        <motion.p
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.55 }}
          className="text-[11px] tracking-[0.25em] uppercase"
          style={{ color: "rgba(237,226,204,0.45)" }}
        >
          Find Your Flock &nbsp;·&nbsp; One Honk at a Time
        </motion.p>

        {/* CTA */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.7 }}
          className="mt-2"
        >
          <GooseButton asChild size="lg">
            <Link href="/login">Enter the Pond</Link>
          </GooseButton>
        </motion.div>
      </div>

      {/* Bottom ornament */}
      <div className="absolute bottom-8 inset-x-0 flex items-center justify-center gap-4 px-10 pointer-events-none">
        <div className="h-px w-16" style={{ background: "linear-gradient(to right, transparent, rgba(201,146,58,0.2))" }} />
        <p className="text-[10px] tracking-widest" style={{ color: "rgba(237,226,204,0.2)" }}>
          No geese were harmed · All honks genuine
        </p>
        <div className="h-px w-16" style={{ background: "linear-gradient(to left, transparent, rgba(201,146,58,0.2))" }} />
      </div>
    </main>
  );
}
