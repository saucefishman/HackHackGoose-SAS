"use client";

import { motion } from "framer-motion";
import GooseSVG from "./GooseSVG";

interface ProfileCardProps {
  name: string;
  bio: string;
  compatibility: number;
  bodyColor?: string;
  beakColor?: string;
  cardColor?: string;
}

const COMPAT_COLORS = [
  { min: 90, bg: "#8aff3c", label: "🔥 Amazing" },
  { min: 80, bg: "#ffe600", label: "⭐ Great" },
  { min: 0, bg: "#00c8ff", label: "👍 Good" },
];

export default function ProfileCard({
  name,
  bio,
  compatibility,
  bodyColor = "#fffde0",
  beakColor = "#ff6b00",
  cardColor = "#fff8b0",
}: ProfileCardProps) {
  const compat = COMPAT_COLORS.find((c) => compatibility >= c.min) ?? COMPAT_COLORS[2];

  return (
    <motion.div
      whileHover={{ y: -4, rotate: 0.8 }}
      transition={{ type: "spring", stiffness: 350, damping: 18 }}
      className="flex items-center gap-3 p-4 rounded-2xl"
      style={{ background: cardColor, border: "3px solid #1a1a1a", boxShadow: "5px 5px 0px #1a1a1a" }}
    >
      {/* Goose avatar */}
      <div
        className="flex-shrink-0 w-16 h-16 rounded-full flex items-center justify-center"
        style={{ background: "white", border: "3px solid #1a1a1a" }}
      >
        <GooseSVG size={50} bodyColor={bodyColor} beakColor={beakColor} />
      </div>

      {/* Info */}
      <div className="flex-1 min-w-0">
        <p className="font-bold text-dark text-lg leading-tight truncate">{name}</p>
        <p className="text-sm text-dark/65 font-medium truncate">{bio}</p>
        <span
          className="inline-block mt-1 text-xs font-bold text-dark px-2 py-0.5 rounded-full"
          style={{ background: compat.bg, border: "1.5px solid #1a1a1a" }}
        >
          {compat.label} · {compatibility}%
        </span>
      </div>

      {/* Honk button */}
      <motion.button
        whileTap={{ scale: 0.84, rotate: -6 }}
        whileHover={{ scale: 1.08 }}
        className="flex-shrink-0 text-sm font-bold px-3 py-2 rounded-xl cursor-pointer text-dark"
        style={{ background: "#ff1f7d", border: "2.5px solid #1a1a1a", boxShadow: "3px 3px 0 #1a1a1a", color: "white" }}
      >
        HONK 🪿
      </motion.button>
    </motion.div>
  );
}
