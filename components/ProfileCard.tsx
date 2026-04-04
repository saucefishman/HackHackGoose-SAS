"use client";

import { motion } from "framer-motion";
import GooseSVG from "./GooseSVG";

interface ProfileCardProps {
  name: string;
  bio: string;
  compatibility: number;
  bodyColor?: string;
  beakColor?: string;
}

export default function ProfileCard({
  name,
  bio,
  compatibility,
  bodyColor = "#ede2cc",
  beakColor = "#c9923a",
}: ProfileCardProps) {
  const compatColor =
    compatibility >= 90 ? "#c9923a" : compatibility >= 80 ? "#a8b865" : "rgba(237,226,204,0.5)";

  return (
    <motion.div
      whileHover={{ y: -2 }}
      transition={{ duration: 0.18 }}
      className="flex items-center gap-4 px-4 py-3.5 relative"
      style={{
        background: "var(--surface)",
        border: "1px solid rgba(201,146,58,0.18)",
        transition: "border-color 0.2s",
      }}
      onMouseEnter={(e) => {
        (e.currentTarget as HTMLElement).style.borderColor = "rgba(201,146,58,0.38)";
      }}
      onMouseLeave={(e) => {
        (e.currentTarget as HTMLElement).style.borderColor = "rgba(201,146,58,0.18)";
      }}
    >
      {/* Goose avatar */}
      <div
        className="flex-shrink-0 w-14 h-14 rounded-full flex items-center justify-center overflow-hidden"
        style={{
          background: "rgba(201,146,58,0.07)",
          border: "1px solid rgba(201,146,58,0.3)",
        }}
      >
        <GooseSVG size={44} bodyColor={bodyColor} beakColor={beakColor} />
      </div>

      {/* Info */}
      <div className="flex-1 min-w-0">
        <p
          className="font-display font-semibold text-base truncate"
          style={{ fontFamily: "var(--font-playfair), Georgia, serif", color: "#ede2cc" }}
        >
          {name}
        </p>
        <p className="text-xs mt-0.5 truncate" style={{ color: "rgba(237,226,204,0.45)" }}>
          {bio}
        </p>
      </div>

      {/* Compatibility + Honk */}
      <div className="flex-shrink-0 flex flex-col items-end gap-2">
        <span
          className="text-xs tabular-nums font-medium tracking-wide"
          style={{ color: compatColor }}
        >
          {compatibility}%
        </span>
        <motion.button
          whileTap={{ scale: 0.88 }}
          className="text-[10px] tracking-[0.2em] uppercase px-2.5 py-1 cursor-pointer"
          style={{
            background: "transparent",
            border: "1px solid rgba(201,146,58,0.35)",
            color: "rgba(201,146,58,0.7)",
          }}
        >
          Honk
        </motion.button>
      </div>
    </motion.div>
  );
}
