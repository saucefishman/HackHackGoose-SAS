"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import GooseSVG from "@/components/GooseSVG";
import GooseButton from "@/components/GooseButton";
import HonkPlayer from "@/components/HonkPlayer";

const interests = ["Bread crumbs", "Aggressive waddling", "Hissing at joggers", "Pond politics", "Migration influencing"];
const personality =
  "A chaotic yet loveable goose with a honk that can shatter glass and a waddle that commands respect. Known for surprising picnickers and questioning authority. Fluent in honk.";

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
    <main className="min-h-screen bg-gradient-to-b from-goose-yellow/30 to-goose-blue/20 flex flex-col">
      {/* Header band */}
      <div className="bg-goose-yellow border-b-2 border-goose-dark px-6 py-4 text-center">
        <h1 className="text-3xl font-bold text-goose-dark">Your Goose Profile 🪿</h1>
        <p className="text-goose-dark/70 text-sm mt-0.5">Congratulations. You are now a goose.</p>
      </div>

      <div className="flex-1 flex flex-col items-center px-6 py-8 gap-6 max-w-lg mx-auto w-full">

        {/* Profile photo */}
        <motion.div
          initial={{ scale: 0.7, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ type: "spring", stiffness: 200, damping: 18 }}
          className="relative"
        >
          <div className="w-36 h-36 rounded-full border-4 border-goose-orange shadow-[4px_4px_0px_#2c2c1e] overflow-hidden bg-goose-blue flex items-center justify-center">
            {photoDataUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={photoDataUrl} alt="Your goose form" className="w-full h-full object-cover" />
            ) : (
              <GooseSVG size={100} />
            )}
          </div>
          {/* Goose badge */}
          <div className="absolute -bottom-2 -right-2 bg-goose-yellow border-2 border-goose-dark rounded-full w-9 h-9 flex items-center justify-center text-lg">
            🪿
          </div>
        </motion.div>

        {/* Name & description */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.15 }}
          className="text-center"
        >
          <h2 className="text-4xl font-bold text-goose-dark">Gerald McHonk</h2>
          <p className="text-goose-dark/60 text-sm mt-0.5">Certified Silly Goose · Level 47</p>
        </motion.div>

        {/* Personality */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.25 }}
          className="bg-goose-white border-2 border-goose-dark rounded-2xl shadow-[3px_3px_0px_#2c2c1e] p-4 w-full"
        >
          <h3 className="font-bold text-goose-dark mb-2 text-sm uppercase tracking-wide">Goose Personality</h3>
          <p className="text-goose-dark/80 text-sm leading-relaxed">{personality}</p>
        </motion.div>

        {/* Interests */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.35 }}
          className="w-full"
        >
          <h3 className="font-bold text-goose-dark mb-3 text-sm uppercase tracking-wide">Interests</h3>
          <div className="flex flex-wrap gap-2">
            {interests.map((interest) => (
              <span
                key={interest}
                className="px-3 py-1.5 bg-goose-green text-white text-sm font-medium rounded-full border-2 border-goose-dark shadow-[2px_2px_0px_#2c2c1e]"
              >
                {interest}
              </span>
            ))}
          </div>
        </motion.div>

        {/* Honk player */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.45 }}
        >
          <HonkPlayer audioUrl={audioUrl} label="Play My Honk 🔊" />
        </motion.div>

        {/* Navigation buttons */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.55 }}
          className="flex gap-4 w-full justify-center"
        >
          <GooseButton variant="secondary" onClick={() => router.push("/form")}>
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
