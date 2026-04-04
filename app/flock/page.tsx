"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import GooseSVG from "@/components/GooseSVG";
import GooseButton from "@/components/GooseButton";
import { createClient } from "@/lib/supabase/client";

interface MatchProfile {
  user_id: string;
  name: string | null;
  goose_img: string | null;
}

const CARD_COLORS = ["#fff8b0", "#ffd6ea", "#ccf5ff", "#d0ffcc", "#edd6ff"];

export default function FlockPage() {
  const router = useRouter();
  const [matches, setMatches] = useState<MatchProfile[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      const supabase = createClient();
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) { router.push("/login"); return; }

      // Fetch my matches array
      const { data: profile } = await supabase
        .from("profiles")
        .select("matches")
        .eq("user_id", user.id)
        .single();

      const matchIds: string[] = profile?.matches ?? [];
      if (matchIds.length === 0) { setLoading(false); return; }

      // Fetch profiles for each matched user
      const { data } = await supabase
        .from("profiles")
        .select("user_id, name, goose_img")
        .in("user_id", matchIds);

      setMatches(data ?? []);
      setLoading(false);
    }
    load();
  }, [router]);

  return (
    <main className="min-h-screen flex flex-col dot-bg" style={{ background: "#fffbee" }}>

      {/* Header */}
      <div
        className="px-6 py-5 text-center"
        style={{ background: "#8aff3c", borderBottom: "4px solid #1a1a1a" }}
      >
        <h1
          className="text-4xl"
          style={{ fontFamily: "var(--font-lilita), Impact, sans-serif", color: "#1a1a1a" }}
        >
          Your Flock 🪿
        </h1>
        <p className="font-semibold text-dark/70 text-sm mt-0.5">Geese who honked back</p>
      </div>

      <div className="flex-1 flex flex-col items-center px-4 py-6 gap-4 max-w-lg mx-auto w-full">
        {loading ? (
          <motion.p
            animate={{ opacity: [0.4, 1, 0.4] }}
            transition={{ duration: 1.4, repeat: Infinity }}
            className="font-bold text-xl mt-20"
            style={{ color: "#c04bff" }}
          >
            Gathering your flock...
          </motion.p>
        ) : matches.length === 0 ? (
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            className="flex flex-col items-center gap-4 text-center mt-20"
          >
            <motion.span
              className="text-7xl"
              animate={{ rotate: [0, -10, 10, 0] }}
              transition={{ duration: 2, repeat: Infinity }}
            >🪿</motion.span>
            <p className="font-bold text-2xl" style={{ fontFamily: "var(--font-lilita)", color: "#ff1f7d" }}>
              No matches yet.
            </p>
            <p className="text-dark/60 font-semibold">Go honk at some geese.</p>
            <GooseButton onClick={() => router.push("/matches")}>Find My Flock →</GooseButton>
          </motion.div>
        ) : (
          <>
            <p className="text-sm font-bold text-dark/50 self-start">{matches.length} goose{matches.length !== 1 ? "es" : ""} in your flock</p>
            {matches.map((match, i) => (
              <motion.div
                key={match.user_id}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.08, type: "spring", stiffness: 260, damping: 20 }}
                className="w-full flex items-center gap-4 p-4 rounded-2xl cursor-pointer"
                style={{
                  background: CARD_COLORS[i % CARD_COLORS.length],
                  border: "3px solid #1a1a1a",
                  boxShadow: "5px 5px 0 #1a1a1a",
                }}
                onClick={() => router.push(`/messages/${match.user_id}`)}
                whileHover={{ y: -3 }}
              >
                {/* Goose avatar */}
                <div
                  className="w-16 h-16 rounded-full overflow-hidden flex-shrink-0 flex items-center justify-center"
                  style={{ border: "3px solid #1a1a1a", background: "#ccf5ff" }}
                >
                  {match.goose_img
                    // eslint-disable-next-line @next/next/no-img-element
                    ? <img src={match.goose_img} alt={match.name ?? "goose"} className="w-full h-full object-cover" />
                    : <GooseSVG size={48} />
                  }
                </div>

                {/* Name */}
                <div className="flex-1 min-w-0">
                  <p className="font-bold text-lg text-dark truncate">
                    {match.name ?? "Unnamed Goose"}
                  </p>
                  <p className="text-sm text-dark/50 font-medium">Tap to start honking</p>
                </div>

                {/* Arrow */}
                <span className="text-2xl flex-shrink-0">→</span>
              </motion.div>
            ))}
          </>
        )}

        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.3 }}
          className="flex gap-3 mt-2"
        >
          <GooseButton variant="secondary" onClick={() => router.push("/profile")}>← Profile</GooseButton>
          <GooseButton onClick={() => router.push("/matches")}>Keep Swiping →</GooseButton>
        </motion.div>
      </div>
    </main>
  );
}
