"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import GooseButton from "@/components/GooseButton";
import { createClient } from "@/lib/supabase/client";

/* Rainbow color cycle for the confetti blobs */
const BLOBS = [
  { color: "#ff1f7d", size: 180, top: -4, left: -6, blur: 0 },
  { color: "#ffe600", size: 220, top: -6, right: -4, blur: 0 },
  { color: "#00c8ff", size: 160, bottom: 5, left: 10, blur: 0 },
  { color: "#8aff3c", size: 140, bottom: 8, right: 8, blur: 0 },
  { color: "#c04bff", size: 120, top: 35, left: 2, blur: 0 },
  { color: "#ff6b00", size: 100, top: 25, right: 3, blur: 0 },
];

const DOTS = [
  { color: "#ff1f7d", x: 8, y: 18 }, { color: "#ffe600", x: 20, y: 7 },
  { color: "#00c8ff", x: 35, y: 22 }, { color: "#8aff3c", x: 55, y: 10 },
  { color: "#c04bff", x: 72, y: 20 }, { color: "#ff6b00", x: 85, y: 8 },
  { color: "#ff1f7d", x: 92, y: 30 }, { color: "#ffe600", x: 5, y: 60 },
  { color: "#00c8ff", x: 15, y: 75 }, { color: "#8aff3c", x: 78, y: 65 },
  { color: "#c04bff", x: 88, y: 78 }, { color: "#ff6b00", x: 42, y: 82 },
  { color: "#ff3838", x: 63, y: 88 }, { color: "#ffe600", x: 25, y: 88 },
];

const TITLE_COLORS = ["#ff1f7d", "#ff6b00", "#ffe600", "#8aff3c", "#00c8ff", "#c04bff", "#ff1f7d", "#ff6b00", "#ffe600", "#8aff3c", "#00c8ff", "#c04bff"];

const TITLE = "Honk Me... Maybe?";
const TYPE_SPEED = 70;          // ms per character
const TOTAL_TYPE_TIME = TITLE.length * TYPE_SPEED;

export default function Home() {
  const router = useRouter();
  const [charCount, setCharCount] = useState(0);

  async function handleGetStarted() {
    const supabase = createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) { router.push("/login"); return; }
    const { data } = await supabase
      .from("profiles")
      .select("personality")
      .eq("user_id", user.id)
      .single();
    router.push(data?.personality ? "/profile" : "/form");
  }

  useEffect(() => {
    if (charCount >= TITLE.length) return;
    const id = setTimeout(() => setCharCount((c) => c + 1), TYPE_SPEED);
    return () => clearTimeout(id);
  }, [charCount]);

  const visibleChars = TITLE.slice(0, charCount);

  return (
    <main className="min-h-screen flex flex-col items-center justify-between overflow-hidden relative dot-bg">

      {/* Big blob corners */}
      {BLOBS.map((b, i) => (
        <div
          key={i}
          className="absolute rounded-full opacity-60 pointer-events-none"
          style={{
            width: b.size,
            height: b.size,
            background: b.color,
            top: b.top !== undefined ? `${b.top}%` : undefined,
            bottom: (b as { bottom?: number }).bottom !== undefined ? `${(b as { bottom?: number }).bottom}%` : undefined,
            left: (b as { left?: number }).left !== undefined ? `${(b as { left?: number }).left}%` : undefined,
            right: (b as { right?: number }).right !== undefined ? `${(b as { right?: number }).right}%` : undefined,
            filter: "blur(2px)",
          }}
        />
      ))}

      {/* Confetti dots */}
      {DOTS.map((d, i) => (
        <motion.div
          key={i}
          className="absolute rounded-full pointer-events-none"
          style={{ width: 14, height: 14, background: d.color, left: `${d.x}%`, top: `${d.y}%`, border: "2px solid #1a1a1a" }}
          animate={{ y: [0, -10, 0], rotate: [0, 180, 360] }}
          transition={{ duration: 2 + i * 0.3, repeat: Infinity, delay: i * 0.2 }}
        />
      ))}

      {/* Main content */}
      <div className="relative z-10 flex flex-col items-center justify-center flex-1 px-6 text-center gap-5 py-12">

        {/* Bouncing goose: glow z-0, mascot z-10 so the halo doesn't tint the image */}
        <motion.div
          animate={{ y: [0, -18, 0], rotate: [0, -3, 3, 0] }}
          transition={{ duration: 1.8, repeat: Infinity, ease: "easeInOut" }}
          className="relative isolate flex items-center justify-center"
        >
          <div
            aria-hidden
            className="pointer-events-none absolute left-1/2 top-1/2 z-0 h-[min(120%,22rem)] w-[min(120%,22rem)] -translate-x-1/2 -translate-y-1/2 rounded-full opacity-70 blur-2xl"
            style={{ background: "#ffe600" }}
          />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/mascot.png"
            alt="Hack Hack Goose mascot"
            width={280}
            height={280}
            className="relative z-10 h-[min(280px,85vw)] w-[min(280px,85vw)] object-contain select-none pointer-events-none"
            draggable={false}
          />
        </motion.div>

        {/* Typewriter rainbow title */}
        <div
          className="flex flex-wrap justify-center leading-none"
          style={{ gap: "0px", minHeight: "clamp(3rem, 10vw, 6rem)" }}
        >
          {visibleChars.split("").map((char, i) => (
            <motion.span
              key={i}
              initial={{ opacity: 0, y: 12, scale: 0.6 }}
              animate={{ opacity: 1, y: [0, -6, 0], scale: 1 }}
              transition={{
                opacity: { duration: 0.15 },
                scale: { duration: 0.2 },
                y: { duration: 0.9, repeat: Infinity, delay: i * 0.07, ease: "easeInOut" },
              }}
              style={{
                fontFamily: "var(--font-lilita), Impact, sans-serif",
                fontSize: "clamp(2.8rem, 9vw, 5.5rem)",
                color: TITLE_COLORS[i % TITLE_COLORS.length],
                WebkitTextStroke: "2.5px #1a1a1a",
                display: "inline-block",
                lineHeight: 1,
              }}
            >
              {char === " " ? "\u00A0" : char}
            </motion.span>
          ))}
          {/* Blinking cursor while typing */}
          {charCount < TITLE.length && (
            <motion.span
              animate={{ opacity: [1, 0] }}
              transition={{ duration: 0.5, repeat: Infinity }}
              style={{
                fontFamily: "var(--font-lilita), Impact, sans-serif",
                fontSize: "clamp(2.8rem, 9vw, 5.5rem)",
                color: TITLE_COLORS[charCount % TITLE_COLORS.length],
                WebkitTextStroke: "2.5px #1a1a1a",
                display: "inline-block",
                lineHeight: 1,
              }}
            >
              |
            </motion.span>
          )}
        </div>

        {/* Subtitle chip */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.35 }}
          className="px-5 py-2 rounded-full font-semibold text-lg text-dark"
          style={{ background: "#ffe600", border: "3px solid #1a1a1a", boxShadow: "4px 4px 0px #1a1a1a" }}
        >
          Find your flock. One honk at a time. 🪿
        </motion.div>

        {/* CTA */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.5 }}
          className="mt-2"
        >
          <GooseButton size="lg" onClick={handleGetStarted}>
            GET STARTED →
          </GooseButton>
        </motion.div>
      </div>

      {/* Footer grass strip */}
      <div className="relative z-10 w-full">
        <svg viewBox="0 0 400 32" className="w-full" preserveAspectRatio="none" height="32">
          <path
            d="M0 32 Q20 8 40 24 Q60 6 80 22 Q100 4 120 20 Q140 2 160 22 Q180 6 200 20 Q220 2 240 22 Q260 6 280 20 Q300 4 320 22 Q340 6 360 20 Q380 4 400 20 L400 32 Z"
            fill="#1a1a1a"
          />
        </svg>
        <div
          className="w-full py-3 text-center text-sm font-semibold text-bg"
          style={{ background: "#1a1a1a" }}
        >
          🪿 No geese were harmed · All honks 100% genuine · 🪿
        </div>
      </div>
    </main>
  );
}
