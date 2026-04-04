"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { motion, type Transition } from "framer-motion";
import GooseSVG from "@/components/GooseSVG";
import GooseButton from "@/components/GooseButton";
import HonkPlayer from "@/components/HonkPlayer";

const interests = [
  "Bread crumbs",
  "Aggressive waddling",
  "Hissing at joggers",
  "Pond politics",
  "Migration influencing",
];

const personality =
  "A chaotic yet loveable goose with a honk that can shatter glass and a waddle that commands respect. Known for surprising picnickers and questioning authority. Fluent in honk.";

const fadeUp = (delay: number) => ({
  initial: { opacity: 0, y: 14 },
  animate: { opacity: 1, y: 0 },
  transition: { delay, duration: 0.55 } satisfies Transition,
});

export default function ProfilePage() {
  const router = useRouter();
  const [photoDataUrl, setPhotoDataUrl] = useState<string | null>(null);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);

  useEffect(() => {
    if (typeof window !== "undefined") {
      setPhotoDataUrl(sessionStorage.getItem("goose_photo") || null);
      setAudioUrl(sessionStorage.getItem("goose_audio") || null);
    }
  }, []);

  return (
    <main
      className="min-h-screen flex flex-col"
      style={{ background: "radial-gradient(ellipse at 50% 0%, #0f2418 0%, #080e0a 55%)" }}
    >
      {/* Header */}
      <div
        className="px-6 py-5 text-center"
        style={{ borderBottom: "1px solid rgba(201,146,58,0.2)" }}
      >
        <p className="text-[10px] tracking-[0.45em] uppercase mb-1" style={{ color: "rgba(201,146,58,0.6)" }}>
          Official Field Record
        </p>
        <h1
          className="font-display italic font-bold"
          style={{ fontFamily: "var(--font-playfair), Georgia, serif", fontSize: "1.9rem", color: "#c9923a" }}
        >
          Your Goose Profile
        </h1>
      </div>

      <div className="flex-1 flex flex-col items-center px-5 py-8 gap-7 max-w-lg mx-auto w-full">

        {/* Photo */}
        <motion.div {...fadeUp(0)} className="relative">
          <div
            className="w-32 h-32 rounded-full overflow-hidden flex items-center justify-center"
            style={{
              background: "var(--surface-2)",
              border: "1px solid rgba(201,146,58,0.5)",
              boxShadow: "0 0 0 4px rgba(201,146,58,0.08), 0 0 30px rgba(201,146,58,0.12)",
            }}
          >
            {photoDataUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={photoDataUrl} alt="Your goose form" className="w-full h-full object-cover" />
            ) : (
              <GooseSVG size={88} bodyColor="#f0e2c0" beakColor="#c9923a" />
            )}
          </div>
          {/* Badge */}
          <div
            className="absolute -bottom-1 -right-1 w-8 h-8 rounded-full flex items-center justify-center text-sm"
            style={{
              background: "var(--surface-2)",
              border: "1px solid rgba(201,146,58,0.5)",
              color: "#c9923a",
            }}
          >
            🪿
          </div>
        </motion.div>

        {/* Name */}
        <motion.div {...fadeUp(0.1)} className="text-center">
          <h2
            className="font-display italic font-bold"
            style={{ fontFamily: "var(--font-playfair), Georgia, serif", fontSize: "2.2rem", color: "#ede2cc" }}
          >
            Gerald McHonk
          </h2>
          <p className="text-xs tracking-widest mt-1" style={{ color: "rgba(201,146,58,0.6)" }}>
            Certified Silly Goose · Level 47
          </p>
        </motion.div>

        {/* Rule */}
        <div className="rule w-full" />

        {/* Personality */}
        <motion.div {...fadeUp(0.2)} className="w-full">
          <p className="text-[10px] tracking-[0.4em] uppercase mb-3" style={{ color: "rgba(201,146,58,0.6)" }}>
            Goose Personality
          </p>
          <p className="text-sm leading-relaxed" style={{ color: "rgba(237,226,204,0.7)" }}>
            {personality}
          </p>
        </motion.div>

        {/* Rule */}
        <div className="rule w-full" />

        {/* Interests */}
        <motion.div {...fadeUp(0.3)} className="w-full">
          <p className="text-[10px] tracking-[0.4em] uppercase mb-3" style={{ color: "rgba(201,146,58,0.6)" }}>
            Known Interests
          </p>
          <div className="flex flex-wrap gap-2">
            {interests.map((interest) => (
              <span
                key={interest}
                className="px-3 py-1 text-xs tracking-wide"
                style={{
                  background: "rgba(201,146,58,0.08)",
                  border: "1px solid rgba(201,146,58,0.3)",
                  color: "#dfa84d",
                }}
              >
                {interest}
              </span>
            ))}
          </div>
        </motion.div>

        {/* Rule */}
        <div className="rule w-full" />

        {/* Honk player */}
        <motion.div {...fadeUp(0.4)}>
          <HonkPlayer audioUrl={audioUrl} label="Play My Honk" />
        </motion.div>

        {/* Actions */}
        <motion.div {...fadeUp(0.5)} className="flex gap-3 w-full justify-center flex-wrap">
          <GooseButton variant="ghost" onClick={() => router.push("/form")}>
            ↩ Redo
          </GooseButton>
          <GooseButton onClick={() => router.push("/matches")}>
            Find My Flock →
          </GooseButton>
        </motion.div>
      </div>
    </main>
  );
}
