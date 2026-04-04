"use client";

import { motion } from "framer-motion";
import GooseSVG from "./GooseSVG";

interface GooseRunningProps {
  radius?: number;
}

export default function GooseRunning({ radius = 90 }: GooseRunningProps) {
  return (
    <div
      className="relative flex items-center justify-center"
      style={{ width: radius * 2 + 80, height: radius * 2 + 80 }}
    >
      {/* Track circle */}
      <div
        className="absolute rounded-full"
        style={{
          width: radius * 2,
          height: radius * 2,
          border: "4px dashed #1a1a1a",
          opacity: 0.25,
        }}
      />

      {/* Orbiting goose */}
      <motion.div
        className="absolute"
        style={{
          width: radius * 2,
          height: radius * 2,
          top: 40,
          left: 40,
        }}
        animate={{ rotate: 360 }}
        transition={{ duration: 2.4, repeat: Infinity, ease: "linear" }}
      >
        {/* Goose positioned at top of orbit, offset outward */}
        <div
          className="absolute"
          style={{ top: -30, left: "50%", transform: "translateX(-50%)" }}
        >
          {/* Leg animation */}
          <motion.div
            animate={{ rotate: [0, 12, 0, -12, 0] }}
            transition={{ duration: 0.4, repeat: Infinity, ease: "linear" }}
          >
            <GooseSVG size={60} bodyColor="#fdfdf5" beakColor="#ff7a00" />
          </motion.div>
        </div>
      </motion.div>
    </div>
  );
}
