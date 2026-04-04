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
  "Reading your honk energy...",
  "Consulting the gay geese council...",
  "We're generating your goose profile now...",
];

export default function HatchingPage() {
  const router = useRouter();
  const [messageIndex, setMessageIndex] = useState(0);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const interval = setInterval(() => {
      setMessageIndex((i) => (i + 1) % messages.length);
    }, 700);

    async function analyzeAndNavigate() {
      try {
        const audioUrl = sessionStorage.getItem("goose_audio");

        if (audioUrl) {
          // Fetch the blob from the blob URL captured in the form page
          const audioBlob = await fetch(audioUrl).then((r) => r.blob());

          const formData = new FormData();
          formData.append("audio", audioBlob, "honk.webm");

          const res = await fetch("/api/analyze-audio", {
            method: "POST",
            body: formData,
          });

          if (res.ok) {
            const { personality } = await res.json();
            sessionStorage.setItem("goose_personality", JSON.stringify(personality));
          } else {
            const body = await res.json().catch(() => ({}));
            console.error("Audio analysis failed:", body.error, body.detail);
            setError(body.error ?? "Something went wrong honk-wise.");
          }
        }
      } catch (err) {
        console.error("Hatching error:", err);
        // Don't block navigation — proceed even if analysis fails
      } finally {
        clearInterval(interval);
        router.push("/profile");
      }
    }

    analyzeAndNavigate();

    return () => {
      clearInterval(interval);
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

      {/* Error (non-blocking) */}
      {error && (
        <p className="text-red-300 text-sm text-center max-w-xs">
          Honk analysis stumbled: {error} — proceeding with a mystery goose.
        </p>
      )}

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
