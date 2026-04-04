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
    bodyColor: "#f5c842",
    beakColor: "#ff7a00",
  },
  {
    name: "Gertrude Waddles",
    bio: "Professional bread-stealer, amateur philosopher",
    compatibility: 91,
    bodyColor: "#fdfdf5",
    beakColor: "#ff7a00",
  },
  {
    name: "Sir Hissington III",
    bio: "Old money. Old pond. Enormous honk.",
    compatibility: 85,
    bodyColor: "#e0f0ff",
    beakColor: "#ff9f40",
  },
  {
    name: "Goosebump McGee",
    bio: "Loves honking at nothing in particular, just vibes",
    compatibility: 79,
    bodyColor: "#ffe8f0",
    beakColor: "#ff5c8a",
  },
  {
    name: "Featherina Von Quack",
    bio: "Influencer. 4.2M feather-followers. Very suspicious of ducks.",
    compatibility: 74,
    bodyColor: "#e8ffe8",
    beakColor: "#5c8a3c",
  },
];

export default function MatchesPage() {
  const router = useRouter();

  return (
    <main className="min-h-screen bg-gradient-to-b from-goose-blue/20 to-goose-green/30 flex flex-col">
      {/* Header */}
      <div className="bg-goose-white border-b-2 border-goose-dark px-6 py-5 text-center sticky top-0 z-10 shadow-[0_2px_0px_#2c2c1e]">
        <h1 className="text-3xl font-bold text-goose-dark">Your Flock 🪿</h1>
        <p className="text-goose-dark/60 text-sm mt-0.5">
          These geese honk your frequency
        </p>
      </div>

      {/* Match list */}
      <div className="flex-1 flex flex-col items-center px-4 py-6 gap-3 max-w-lg mx-auto w-full">
        {mockMatches.length > 0 ? (
          <>
            {mockMatches.map((match, i) => (
              <motion.div
                key={match.name}
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: i * 0.1, type: "spring", stiffness: 200 }}
                className="w-full"
              >
                <ProfileCard {...match} />
              </motion.div>
            ))}

            <motion.p
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.6 }}
              className="text-xs text-goose-dark/40 text-center mt-4 font-medium"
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
            <span className="text-6xl">🪿</span>
            <p className="text-goose-dark font-bold text-xl">The pond is empty.</p>
            <p className="text-goose-dark/60">Honk louder.</p>
          </motion.div>
        )}

        {/* Back button */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.7 }}
          className="mt-4"
        >
          <GooseButton variant="secondary" onClick={() => router.push("/profile")}>
            ← Back to Profile
          </GooseButton>
        </motion.div>
      </div>
    </main>
  );
}
