"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import GooseSVG from "@/components/GooseSVG";
import GooseButton from "@/components/GooseButton";
import { createClient } from "@/lib/supabase/client";

interface Match {
  user_id: string;
  name: string | null;
  goose_img: string | null;
}

export default function MessagesPage() {
  const router = useRouter();
  const [matches, setMatches] = useState<Match[]>([]);
  const [loading, setLoading] = useState(true);

  console.log("[messages] component rendered");

  useEffect(() => {
    console.log("[messages] useEffect fired");
    async function load() {
      const supabase = createClient();
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) { router.push("/login"); return; }

      const myId = user.id;
      console.log("[messages] my id:", myId);

      const { data: iLiked, error: e1 } = await supabase
        .from("swipes")
        .select("swiped_id")
        .eq("swiper_id", myId)
        .eq("direction", "like");

      console.log("[messages] I liked:", iLiked, "error:", e1);

      const iLikedIds = (iLiked ?? []).map((r) => r.swiped_id as string);

      if (iLikedIds.length === 0) { console.log("[messages] bailed: I liked nobody"); setLoading(false); return; }

      const { data: likedMe, error: e2 } = await supabase
        .from("swipes")
        .select("swiper_id")
        .in("swiper_id", iLikedIds)
        .eq("swiped_id", myId)
        .eq("direction", "like");

      console.log("[messages] liked me back:", likedMe, "error:", e2);

      const mutualIds = (likedMe ?? []).map((r) => r.swiper_id as string);

      if (mutualIds.length === 0) { console.log("[messages] bailed: no mutual likes"); setLoading(false); return; }

      const { data: profiles, error: e3 } = await supabase
        .from("profiles")
        .select("user_id, name, goose_img")
        .in("user_id", mutualIds);

      console.log("[messages] mutual profiles:", profiles, "error:", e3);

      setMatches(profiles ?? []);
      setLoading(false);
    }
    load();
  }, [router]);

  if (loading) {
    return (
      <main className="min-h-screen flex items-center justify-center" style={{ background: "#fffbee" }}>
        <motion.p
          animate={{ opacity: [0.4, 1, 0.4] }}
          transition={{ duration: 1.4, repeat: Infinity }}
          className="font-bold text-xl"
          style={{ color: "#c04bff" }}
        >
          Gathering the flock...
        </motion.p>
      </main>
    );
  }

  return (
    <main className="min-h-screen flex flex-col" style={{ background: "#fffbee" }}>
      <div
        className="px-6 py-5 text-center"
        style={{ background: "#c04bff", borderBottom: "4px solid #1a1a1a" }}
      >
        <h1
          className="text-4xl text-white"
          style={{ fontFamily: "var(--font-lilita), Impact, sans-serif", WebkitTextStroke: "1px #1a1a1a" }}
        >
          Honk Inbox 🪿
        </h1>
        <p className="text-white/80 font-semibold text-sm mt-0.5">
          {matches.length} mutual {matches.length === 1 ? "goose" : "geese"}
        </p>
      </div>

      <div className="flex-1 flex flex-col gap-3 p-4">
        {matches.length === 0 ? (
          <div className="flex-1 flex flex-col items-center justify-center gap-4">
            <motion.span
              className="text-7xl"
              animate={{ rotate: [0, -10, 10, 0] }}
              transition={{ duration: 2, repeat: Infinity }}
            >🪿</motion.span>
            <p className="font-bold text-xl text-center" style={{ fontFamily: "var(--font-lilita)", color: "#ff1f7d" }}>
              No mutual matches yet.
            </p>
            <p className="text-dark/60 font-semibold text-sm">Go honk at some geese first.</p>
            <GooseButton onClick={() => router.push("/matches")}>Find Your Flock →</GooseButton>
          </div>
        ) : (
          matches.map((match, i) => (
            <motion.button
              key={match.user_id}
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.07 }}
              onClick={() => router.push(`/messages/${match.user_id}`)}
              className="flex items-center gap-4 w-full text-left rounded-2xl p-3 cursor-pointer"
              style={{
                background: "white",
                border: "3px solid #1a1a1a",
                boxShadow: "4px 4px 0 #1a1a1a",
              }}
            >
              <div
                className="w-14 h-14 rounded-xl overflow-hidden flex-shrink-0 flex items-center justify-center"
                style={{ border: "2px solid #1a1a1a", background: "#ccf5ff" }}
              >
                {match.goose_img
                  ? <img src={match.goose_img} alt="goose" className="w-full h-full object-cover" /> // eslint-disable-line @next/next/no-img-element
                  : <GooseSVG size={36} />
                }
              </div>
              <div className="flex-1 min-w-0">
                <p className="font-bold text-base truncate" style={{ color: "#1a1a1a" }}>
                  {match.name ?? "Unnamed Goose"}
                </p>
                <p className="text-sm font-semibold" style={{ color: "#c04bff" }}>tap to honk 🔊</p>
              </div>
              <span className="text-2xl">→</span>
            </motion.button>
          ))
        )}
      </div>

      <div className="p-4 pb-6">
        <GooseButton variant="secondary" size="sm" onClick={() => router.push("/profile")}>
          ← Back to Profile
        </GooseButton>
      </div>
    </main>
  );
}
