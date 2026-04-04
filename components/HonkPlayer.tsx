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
      whileHover={{
        background: "rgba(201, 146, 58, 0.18)",
        borderColor: "rgba(201,146,58,0.7)",
      }}
      whileTap={{ scale: 0.96 }}
      transition={{ duration: 0.15 }}
      className="flex items-center gap-3 px-5 py-2.5 cursor-pointer"
      style={{
        background: "rgba(201, 146, 58, 0.08)",
        border: "1px solid rgba(201,146,58,0.4)",
        color: "#dfa84d",
      }}
    >
      {/* Waveform icon */}
      <div className="flex items-center gap-[3px] h-4">
        {[3, 6, 4, 7, 5, 3, 6].map((h, i) => (
          <motion.div
            key={i}
            className="w-[2px] rounded-full"
            style={{ background: "#c9923a", height: playing ? undefined : h * 1.5 }}
            animate={playing ? { height: [h, h * 2.2, h, h * 1.6, h] } : { height: h * 1.5 }}
            transition={playing ? { duration: 0.6, repeat: Infinity, delay: i * 0.07 } : {}}
          />
        ))}
      </div>

      <span className="text-xs tracking-[0.2em] uppercase">
        {playing ? "Honking..." : label}
      </span>
    </motion.button>
  );
}
