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
    bodyColor: "#ffe066",
    beakColor: "#ff6b00",
    cardColor: "#fff8b0",
  },
  {
    name: "Gertrude Waddles",
    bio: "Professional bread-stealer, amateur philosopher",
    compatibility: 91,
    bodyColor: "#fffde0",
    beakColor: "#ff6b00",
    cardColor: "#ffd6ea",
  },
  {
    name: "Sir Hissington III",
    bio: "Old money. Old pond. Enormous honk.",
    compatibility: 85,
    bodyColor: "#cceeff",
    beakColor: "#00c8ff",
    cardColor: "#ccf5ff",
  },
  {
    name: "Goosebump McGee",
    bio: "Loves honking at nothing in particular, just vibes",
    compatibility: 79,
    bodyColor: "#e8d0ff",
    beakColor: "#c04bff",
    cardColor: "#edd6ff",
  },
  {
    name: "Featherina Von Quack",
    bio: "Influencer. 4.2M feather-followers. Very suspicious of ducks.",
    compatibility: 74,
    bodyColor: "#d0ffcc",
    beakColor: "#5caa3c",
    cardColor: "#e8ff9e",
  },
];

export default function MatchesPage() {
  const router = useRouter();

  return (
    <main className="min-h-screen flex flex-col dot-bg" style={{ background: "#fffbee" }}>

      {/* Header */}
      <div
        className="px-6 py-5 text-center sticky top-0 z-10"
        style={{ background: "#c04bff", borderBottom: "4px solid #1a1a1a" }}
      >
        <h1
          className="text-4xl text-white"
          style={{ fontFamily: "var(--font-lilita), Impact, sans-serif", WebkitTextStroke: "1px #1a1a1a" }}
        >
          Your Flock 🪿
        </h1>
        <p className="text-white/80 font-semibold text-sm mt-0.5">These geese honk your frequency</p>
      </div>

      {/* Match list */}
      <div className="flex-1 flex flex-col items-center px-4 py-6 gap-4 max-w-lg mx-auto w-full">
        {mockMatches.length > 0 ? (
          <>
            {mockMatches.map((match, i) => (
              <motion.div
                key={match.name}
                initial={{ opacity: 0, x: -24 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: i * 0.1, type: "spring", stiffness: 240, damping: 20 }}
                className="w-full"
              >
                <ProfileCard
                  name={match.name}
                  bio={match.bio}
                  compatibility={match.compatibility}
                  bodyColor={match.bodyColor}
                  beakColor={match.beakColor}
                  cardColor={match.cardColor}
                />
              </motion.div>
            ))}

            <motion.p
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.65 }}
              className="text-sm text-dark/40 text-center mt-2 font-semibold"
            >
              🪿 You&apos;ve reached the end of the pond
            </motion.p>
          </>
        ) : (
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            className="flex-1 flex flex-col items-center justify-center gap-4 text-center py-20"
          >
            <motion.span
              className="text-7xl"
              animate={{ rotate: [0, -10, 10, 0] }}
              transition={{ duration: 2, repeat: Infinity }}
            >🪿</motion.span>
            <p className="font-bold text-2xl" style={{ fontFamily: "var(--font-lilita)", color: "#ff1f7d" }}>
              The pond is empty.
            </p>
            <p className="text-dark/60 font-semibold">Honk louder.</p>
          </motion.div>
        )}

        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.75 }}
          className="mt-2"
        >
          <GooseButton variant="secondary" onClick={() => router.push("/profile")}>
            ← Back to Profile
          </GooseButton>
        </motion.div>
      </div>
    </main>
  );
}
