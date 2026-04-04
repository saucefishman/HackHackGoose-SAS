"use client";

import { motion } from "framer-motion";

export default function MessagesPage() {
  return (
    <div className="flex min-h-[50vh] flex-1 flex-col items-center justify-center gap-4 px-6 py-12 md:min-h-0">
      <motion.span
        className="text-7xl"
        animate={{ rotate: [0, -10, 10, 0] }}
        transition={{ duration: 2, repeat: Infinity }}
        aria-hidden
      >
        🪿
      </motion.span>
      <p
        className="max-w-sm text-center text-xl font-bold"
        style={{ fontFamily: "var(--font-lilita)", color: "#c04bff" }}
      >
        Choose a conversation from your inbox to start honking.
      </p>
      <p className="hidden text-center text-sm font-semibold text-dark/55 md:block md:max-w-sm">
        The inbox stays on the left while you chat on the right.
      </p>
    </div>
  );
}
