"use client";

import { useState, useRef, useEffect } from "react";
import { motion } from "framer-motion";

interface HonkPlayerProps {
  audioUrl?: string | null;
  label?: string;
}

export default function HonkPlayer({ audioUrl, label = "Play My Honk" }: HonkPlayerProps) {
  const [playing, setPlaying] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    const prev = audioRef.current;
    if (prev) {
      prev.pause();
      prev.onended = null;
    }
    setPlaying(false);
    if (audioUrl) {
      const audio = new Audio(audioUrl);
      audio.onended = () => setPlaying(false);
      audioRef.current = audio;
    } else {
      audioRef.current = null;
    }
  }, [audioUrl]);

  const toggle = () => {
    if (!audioRef.current) return;
    if (playing) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
      setPlaying(false);
    } else {
      audioRef.current.play().then(() => setPlaying(true)).catch((err) => {
        console.error("Audio playback failed:", err);
      });
    }
  };

  return (
    <motion.button
      onClick={toggle}
      whileHover={{ scale: 1.08, rotate: -2 }}
      whileTap={{ scale: 0.92, rotate: 3 }}
      transition={{ type: "spring", stiffness: 400, damping: 16 }}
      className="flex items-center gap-3 px-6 py-3 cursor-pointer font-bold text-dark text-lg rounded-2xl"
      style={{
        background: playing ? "#ff1f7d" : "#00c8ff",
        border: "3px solid #1a1a1a",
        boxShadow: "5px 5px 0px #1a1a1a",
        color: playing ? "white" : "#1a1a1a",
        transition: "background 0.2s",
      }}
    >
      {/* Animated speaker */}
      <span className="text-2xl">{playing ? "📢" : "🔊"}</span>
      <span>{playing ? "HONKING... 🪿" : label}</span>

      {/* Sound wave bars when playing */}
      {playing && (
        <div className="flex items-center gap-[3px] h-5">
          {[4, 7, 5, 8, 4].map((h, i) => (
            <motion.div
              key={i}
              className="w-[3px] rounded-full bg-white"
              animate={{ height: [h, h * 2.5, h] }}
              transition={{ duration: 0.45, repeat: Infinity, delay: i * 0.08 }}
            />
          ))}
        </div>
      )}
    </motion.button>
  );
}
