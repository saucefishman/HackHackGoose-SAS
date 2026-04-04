"use client";

import { motion } from "framer-motion";
import { useRouter } from "next/navigation";
import ProfileCard from "@/components/ProfileCard";
import GooseButton from "@/components/GooseButton";

const mockMatches = [
  {
    name: "Honkzilla McFlap",
    bio: "Enjoys long walks by the pond and startling cyclists",
    compatibility: 97,
    bodyColor: "#f5e6c8",
    beakColor: "#c9923a",
  },
  {
    name: "Gertrude Waddles",
    bio: "Professional bread-stealer, amateur philosopher",
    compatibility: 91,
    bodyColor: "#ede2cc",
    beakColor: "#c9923a",
  },
  {
    name: "Sir Hissington III",
    bio: "Old money. Old pond. Enormous honk.",
    compatibility: 85,
    bodyColor: "#d5e8f0",
    beakColor: "#7ab8d0",
  },
  {
    name: "Goosebump McGee",
    bio: "Loves honking at nothing in particular, just vibes",
    compatibility: 79,
    bodyColor: "#f0dde8",
    beakColor: "#b06080",
  },
  {
    name: "Featherina Von Quack",
    bio: "Influencer. 4.2M feather-followers. Very suspicious of ducks.",
    compatibility: 74,
    bodyColor: "#d5eed8",
    beakColor: "#4a9e5c",
  },
];

export default function MatchesPage() {
  const router = useRouter();

  return (
    <main
      className="min-h-screen flex flex-col"
      style={{ background: "radial-gradient(ellipse at 50% 0%, #0f2418 0%, #080e0a 55%)" }}
    >
      {/* Sticky header */}
      <div
        className="sticky top-0 z-10 px-6 py-5 text-center"
        style={{
          background: "rgba(8,14,10,0.9)",
          backdropFilter: "blur(12px)",
          borderBottom: "1px solid rgba(201,146,58,0.18)",
        }}
      >
        <p className="text-[10px] tracking-[0.45em] uppercase mb-1" style={{ color: "rgba(201,146,58,0.6)" }}>
          Compatibility Report
        </p>
        <h1
          className="font-display italic font-bold"
          style={{ fontFamily: "var(--font-playfair), Georgia, serif", fontSize: "1.9rem", color: "#c9923a" }}
        >
          Your Flock
        </h1>
        <p className="text-xs mt-1 tracking-widest" style={{ color: "rgba(237,226,204,0.35)" }}>
          These geese honk your frequency
        </p>
      </div>

      {/* Match list */}
      <div className="flex-1 flex flex-col items-center px-4 py-6 gap-2.5 max-w-lg mx-auto w-full">
        {mockMatches.length > 0 ? (
          <>
            {mockMatches.map((match, i) => (
              <motion.div
                key={match.name}
                initial={{ opacity: 0, x: -16 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: i * 0.08, duration: 0.5, ease: "easeOut" }}
                className="w-full"
              >
                <ProfileCard {...match} />
              </motion.div>
            ))}

            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.55 }}
              className="flex items-center gap-4 w-full mt-4"
            >
              <div className="h-px flex-1" style={{ background: "rgba(201,146,58,0.15)" }} />
              <p className="text-[10px] tracking-widest" style={{ color: "rgba(237,226,204,0.25)" }}>
                End of the pond
              </p>
              <div className="h-px flex-1" style={{ background: "rgba(201,146,58,0.15)" }} />
            </motion.div>
          </>
        ) : (
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="flex-1 flex flex-col items-center justify-center gap-4 text-center py-20"
          >
            <span className="text-5xl opacity-40">🪿</span>
            <p
              className="font-display italic font-semibold text-xl"
              style={{ fontFamily: "var(--font-playfair), Georgia, serif", color: "#c9923a" }}
            >
              The pond is empty.
            </p>
            <p className="text-sm tracking-widest" style={{ color: "rgba(237,226,204,0.35)" }}>
              Honk louder.
            </p>
          </motion.div>
        )}

        {/* Back button */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.65 }}
          className="mt-3"
        >
          <GooseButton variant="ghost" onClick={() => router.push("/profile")}>
            ← Back to Profile
          </GooseButton>
        </motion.div>
      </div>
    </main>
  );
}
