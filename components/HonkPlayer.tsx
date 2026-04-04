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
    if (audioUrl) {
      audioRef.current = new Audio(audioUrl);
      audioRef.current.onended = () => setPlaying(false);
    }
  }, [audioUrl]);

  const toggle = () => {
    if (!audioRef.current) return;
    if (playing) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
      setPlaying(false);
    } else {
      audioRef.current.play();
      setPlaying(true);
    }
  };

  return (
    <motion.button
      onClick={toggle}
      whileHover={{ scale: 1.08 }}
      whileTap={{ scale: 0.92 }}
      className="flex items-center gap-3 px-5 py-3 bg-goose-yellow border-2 border-goose-dark rounded-2xl shadow-[3px_3px_0px_#2c2c1e] font-semibold text-goose-dark hover:bg-goose-orange hover:text-white transition-colors cursor-pointer"
    >
      {/* Beak icon */}
      <svg width="28" height="28" viewBox="0 0 28 28" fill="none">
        <ellipse cx="14" cy="14" rx="11" ry="11" fill="white" stroke="#2c2c1e" strokeWidth="2" />
        <path d="M10 13 L20 10 L10 17 Z" fill="#ff7a00" stroke="#2c2c1e" strokeWidth="1.2" strokeLinejoin="round" />
        {playing && (
          <>
            <line x1="22" y1="10" x2="25" y2="8" stroke="#ff7a00" strokeWidth="2" strokeLinecap="round" />
            <line x1="23" y1="14" x2="27" y2="14" stroke="#ff7a00" strokeWidth="2" strokeLinecap="round" />
            <line x1="22" y1="18" x2="25" y2="20" stroke="#ff7a00" strokeWidth="2" strokeLinecap="round" />
          </>
        )}
      </svg>
      <span>{playing ? "HONKING... 🔊" : label}</span>
    </motion.button>
  );
}
