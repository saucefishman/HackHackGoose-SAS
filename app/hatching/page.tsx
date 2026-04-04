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
  "We're generating your goose profile now...",
];

export default function HatchingPage() {
  const router = useRouter();
  const [messageIndex, setMessageIndex] = useState(0);

  useEffect(() => {
    const interval = setInterval(() => {
      setMessageIndex((i) => (i + 1) % messages.length);
    }, 700);

    const timeout = setTimeout(() => {
      clearInterval(interval);
      router.push("/profile");
    }, 4200);

    return () => {
      clearInterval(interval);
      clearTimeout(timeout);
    };
  }, [router]);

  return (
    <main className="min-h-screen bg-goose-green flex flex-col items-center justify-center gap-10 px-6">
      {/* Animated title */}
      <motion.h1
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        className="text-3xl md:text-4xl font-bold text-goose-yellow text-center drop-shadow-[2px_2px_0px_#2c2c1e]"
      >
        Hatching Your Goose... 🥚
      </motion.h1>

      {/* Running goose */}
      <GooseRunning radius={90} />

      {/* Status text */}
      <div className="h-10 flex items-center justify-center">
        <AnimatePresence mode="wait">
          <motion.p
            key={messageIndex}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.3 }}
            className="text-goose-white text-lg font-medium text-center"
          >
            {messages[messageIndex]}
          </motion.p>
        </AnimatePresence>
      </div>

      {/* Progress dots */}
      <div className="flex gap-2">
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <motion.div
            key={i}
            className="w-3 h-3 rounded-full bg-goose-yellow"
            animate={{ opacity: [0.3, 1, 0.3], scale: [0.8, 1.2, 0.8] }}
            transition={{
              duration: 1.2,
              repeat: Infinity,
              delay: i * 0.2,
              ease: "easeInOut",
            }}
          />
        ))}
      </div>
    </main>
  );
}
