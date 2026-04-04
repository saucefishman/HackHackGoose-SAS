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
  bodyColor = "#fdfdf5",
  beakColor = "#ff7a00",
}: ProfileCardProps) {
  return (
    <motion.div
      whileHover={{ y: -4, rotate: 0.5 }}
      transition={{ type: "spring", stiffness: 300, damping: 20 }}
      className="bg-goose-white border-2 border-goose-dark rounded-2xl shadow-[4px_4px_0px_#2c2c1e] p-4 flex items-center gap-4"
    >
      {/* Goose avatar */}
      <div className="flex-shrink-0 bg-goose-blue rounded-full border-2 border-goose-dark p-2 w-16 h-16 flex items-center justify-center">
        <GooseSVG size={48} bodyColor={bodyColor} beakColor={beakColor} />
      </div>

      {/* Info */}
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 mb-1">
          <span className="font-bold text-goose-dark text-lg truncate">{name}</span>
          <span className="flex-shrink-0 text-xs font-bold bg-goose-yellow border border-goose-dark rounded-full px-2 py-0.5">
            {compatibility}% compatible
          </span>
        </div>
        <p className="text-sm text-goose-dark opacity-75 truncate">{bio}</p>
      </div>

      {/* Honk button */}
      <motion.button
        whileTap={{ scale: 0.85, rotate: -5 }}
        className="flex-shrink-0 text-xs font-bold bg-goose-yellow border-2 border-goose-dark rounded-xl px-3 py-2 shadow-[2px_2px_0px_#2c2c1e] hover:bg-goose-orange hover:text-white transition-colors cursor-pointer"
      >
        HONK 🪿
      </motion.button>
    </motion.div>
  );
}
