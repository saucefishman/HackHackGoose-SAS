"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import GooseRunning from "@/components/GooseRunning";

const messages = [
  "Counting your feathers...",
  "Locating your honk...",
  "Applying beak...",
  "Fluffing your tail...",
  "Calibrating waddle...",
  "Generating your goose profile...",
];

const TOTAL_DURATION = 4200;
const INTERVAL = 700;

export default function HatchingPage() {
  const router = useRouter();
  const [messageIndex, setMessageIndex] = useState(0);
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    const msgInterval = setInterval(() => {
      setMessageIndex((i) => (i + 1) % messages.length);
    }, INTERVAL);

    const progInterval = setInterval(() => {
      setProgress((p) => Math.min(p + 100 / (TOTAL_DURATION / 50), 100));
    }, 50);

    const timeout = setTimeout(() => {
      clearInterval(msgInterval);
      clearInterval(progInterval);
      router.push("/profile");
    }, TOTAL_DURATION);

    return () => {
      clearInterval(msgInterval);
      clearInterval(progInterval);
      clearTimeout(timeout);
    };
  }, [router]);

  return (
    <main
      className="min-h-screen flex flex-col items-center justify-center gap-10 px-6"
      style={{ background: "radial-gradient(ellipse at 50% 40%, #0f2418 0%, #080e0a 70%)" }}
    >
      {/* Header */}
      <motion.div
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6 }}
        className="text-center"
      >
        <p className="text-[10px] tracking-[0.45em] uppercase mb-3" style={{ color: "rgba(201,146,58,0.6)" }}>
          Transformation in Progress
        </p>
        <h1
          className="font-display italic font-bold"
          style={{
            fontFamily: "var(--font-playfair), Georgia, serif",
            fontSize: "clamp(1.8rem, 5vw, 2.6rem)",
            color: "#c9923a",
            textShadow: "0 0 30px rgba(201,146,58,0.2)",
          }}
        >
          Hatching Your Goose
        </h1>
      </motion.div>

      {/* Divider */}
      <div className="rule w-48" />

      {/* Running goose animation */}
      <motion.div
        initial={{ opacity: 0, scale: 0.9 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ delay: 0.2, duration: 0.5 }}
      >
        <GooseRunning radius={90} />
      </motion.div>

      {/* Status message */}
      <div className="h-8 flex items-center justify-center">
        <AnimatePresence mode="wait">
          <motion.p
            key={messageIndex}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.3 }}
            className="text-sm tracking-widest text-center"
            style={{ color: "rgba(237,226,204,0.55)", fontVariantNumeric: "tabular-nums" }}
          >
            {messages[messageIndex]}
          </motion.p>
        </AnimatePresence>
      </div>

      {/* Progress bar */}
      <div className="w-64">
        <div
          className="w-full h-px overflow-hidden"
          style={{ background: "rgba(201,146,58,0.15)" }}
        >
          <motion.div
            className="h-full"
            style={{ background: "linear-gradient(to right, #c9923a, #dfa84d)", transformOrigin: "left" }}
            animate={{ scaleX: progress / 100 }}
            transition={{ ease: "linear" }}
          />
        </div>
        <div className="flex justify-between mt-2">
          <span className="text-[10px] tracking-widest" style={{ color: "rgba(201,146,58,0.4)" }}>0%</span>
          <span className="text-[10px] tracking-widest tabular-nums" style={{ color: "rgba(201,146,58,0.4)" }}>{Math.round(progress)}%</span>
        </div>
      </div>
    </main>
  );
}
