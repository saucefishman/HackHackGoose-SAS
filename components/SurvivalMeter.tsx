"use client";

import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import type { SurvivalScore } from "@/app/api/survival-score/route";
import type { GoosePersonality } from "@/app/api/analyze-audio/route";

const VERDICT_COLORS: Record<string, string> = {
  "Apex Predator 🦅": "#8aff3c",
  "Thriving 🌿": "#00c8ff",
  "Holding On 😤": "#ffe600",
  "At Risk ⚠️": "#ff6b00",
  "Critically Endangered 🦺": "#ff1f7d",
  "Functionally Extinct 💀": "#c04bff",
};

function getMeterColor(score: number) {
  if (score >= 75) return "#8aff3c";
  if (score >= 50) return "#ffe600";
  if (score >= 25) return "#ff6b00";
  return "#ff1f7d";
}

interface Props {
  personality: GoosePersonality;
}

export default function SurvivalMeter({ personality }: Props) {
  const [score, setScore] = useState<SurvivalScore | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [expanded, setExpanded] = useState(false);

  async function analyze() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/survival-score", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ personality }),
      });
      const data = await res.json();
      if (!res.ok) { setError(data.error ?? "Something went wrong"); return; }
      setScore(data.score);
      setExpanded(true);
    } catch (err) {
      setError(String(err));
    } finally {
      setLoading(false);
    }
  }

  const verdictColor = score ? (VERDICT_COLORS[score.verdict] ?? "#ffe600") : "#ffe600";

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.4 }}
      className="w-full rounded-2xl overflow-hidden"
      style={{ border: "3px solid #1a1a1a", boxShadow: "5px 5px 0 #1a1a1a" }}
    >
      {/* Header */}
      <div
        className="px-4 py-3 flex items-center justify-between cursor-pointer"
        style={{ background: "#1a1a1a" }}
        onClick={() => score && setExpanded((e) => !e)}
      >
        <div className="flex items-center gap-2">
          <span className="text-xl">🧬</span>
          <span className="font-bold text-white text-sm uppercase tracking-wide">Wild Survival Rating</span>
        </div>
        {score && (
          <span className="text-white/60 text-sm">{expanded ? "▲" : "▼"}</span>
        )}
      </div>

      <div className="p-4 flex flex-col gap-4" style={{ background: "#fff8b0" }}>
        {!score && !loading && (
          <div className="flex flex-col items-center gap-3 py-2">
            <p className="text-sm text-dark/60 font-medium text-center">
              Would your goose survive in the wild? Let natural selection decide.
            </p>
            <motion.button
              whileTap={{ scale: 0.94 }}
              onClick={analyze}
              className="px-5 py-2.5 rounded-xl font-bold text-dark cursor-pointer text-sm"
              style={{ background: "#ffe600", border: "2.5px solid #1a1a1a", boxShadow: "3px 3px 0 #1a1a1a" }}
            >
              🌿 Run Natural Selection
            </motion.button>
            {error && <p className="text-xs text-red-500 font-semibold">{error}</p>}
          </div>
        )}

        {loading && (
          <div className="flex flex-col items-center gap-2 py-4">
            <motion.div
              animate={{ rotate: 360 }}
              transition={{ duration: 1, repeat: Infinity, ease: "linear" }}
              className="text-3xl"
            >
              🪿
            </motion.div>
            <p className="text-sm font-bold text-dark/60 animate-pulse">Consulting Darwin...</p>
          </div>
        )}

        <AnimatePresence>
          {score && expanded && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              className="flex flex-col gap-4 overflow-hidden"
            >
              {/* Overall score */}
              <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between">
                  <span
                    className="px-3 py-1 rounded-full font-bold text-sm text-dark"
                    style={{ background: verdictColor, border: "2px solid #1a1a1a" }}
                  >
                    {score.verdict}
                  </span>
                  <span className="font-bold text-2xl text-dark">{score.overall}%</span>
                </div>
                {/* Overall bar */}
                <div className="w-full h-4 rounded-full overflow-hidden" style={{ background: "#1a1a1a22", border: "2px solid #1a1a1a" }}>
                  <motion.div
                    initial={{ width: 0 }}
                    animate={{ width: `${score.overall}%` }}
                    transition={{ duration: 1, ease: "easeOut", delay: 0.1 }}
                    className="h-full rounded-full"
                    style={{ background: getMeterColor(score.overall) }}
                  />
                </div>
                <p className="text-sm text-dark/70 font-medium italic">&ldquo;{score.summary}&rdquo;</p>
              </div>

              {/* Trait breakdown */}
              <div className="flex flex-col gap-2.5">
                {score.traits.map((trait, i) => (
                  <motion.div
                    key={trait.name}
                    initial={{ opacity: 0, x: -10 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: 0.15 + i * 0.08 }}
                    className="flex flex-col gap-1"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-bold text-dark">
                        {trait.emoji} {trait.name}
                      </span>
                      <span className="text-sm font-bold text-dark/60">{trait.score}%</span>
                    </div>
                    <div className="w-full h-2.5 rounded-full overflow-hidden" style={{ background: "#1a1a1a22", border: "1.5px solid #1a1a1a" }}>
                      <motion.div
                        initial={{ width: 0 }}
                        animate={{ width: `${trait.score}%` }}
                        transition={{ duration: 0.8, ease: "easeOut", delay: 0.2 + i * 0.08 }}
                        className="h-full rounded-full"
                        style={{ background: getMeterColor(trait.score) }}
                      />
                    </div>
                    <p className="text-xs text-dark/50 font-medium">{trait.reason}</p>
                  </motion.div>
                ))}
              </div>

              {/* Re-run */}
              <button
                onClick={analyze}
                className="text-xs font-bold text-dark/40 underline cursor-pointer self-center"
              >
                Re-run analysis
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </motion.div>
  );
}
