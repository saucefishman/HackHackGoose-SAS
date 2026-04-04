"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import GooseSVG from "@/components/GooseSVG";
import GooseButton from "@/components/GooseButton";
import { createClient } from "@/lib/supabase/client";
import type { GoosePersonality } from "@/app/api/analyze-audio/route";

interface MatchProfile {
  user_id: string;
  name: string | null;
  goose_img: string | null;
  personality: GoosePersonality | null;
  audio_url: string | null;
}

const CARD_COLORS = ["#fff8b0", "#ffd6ea", "#ccf5ff", "#d0ffcc", "#edd6ff"];
const INTEREST_COLORS = ["#ff1f7d", "#ff6b00", "#ffe600", "#8aff3c", "#00c8ff", "#c04bff"];

export default function FlockPage() {
  const router = useRouter();
  const [matches, setMatches] = useState<MatchProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [myUserId, setMyUserId] = useState<string | null>(null);
  const [myGooseImg, setMyGooseImg] = useState<string | null>(null);
  const [selected, setSelected] = useState<MatchProfile | null>(null);
  const [removing, setRemoving] = useState<string | null>(null);
  const [kidUrl, setKidUrl] = useState<string | null>(null);
  const [kidLoading, setKidLoading] = useState(false);
  const [kidError, setKidError] = useState<string | null>(null);

  useEffect(() => {
    async function load() {
      const supabase = createClient();
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) { router.push("/login"); return; }
      setMyUserId(user.id);

      const { data: profile } = await supabase
        .from("profiles")
        .select("matches, goose_img")
        .eq("user_id", user.id)
        .single();

      setMyGooseImg(profile?.goose_img ?? null);

      const matchIds: string[] = profile?.matches ?? [];
      if (matchIds.length === 0) { setLoading(false); return; }

      const { data } = await supabase
        .from("profiles")
        .select("user_id, name, goose_img, personality, audio_url")
        .in("user_id", matchIds);

      setMatches(data ?? []);
      setLoading(false);
    }
    load();
  }, [router]);

  async function makeKid(match: MatchProfile) {
    if (!myGooseImg || !match.goose_img) {
      setKidError("Both geese need a portrait first.");
      return;
    }
    setKidLoading(true);
    setKidUrl(null);
    setKidError(null);
    try {
      // Fetch both images as blobs and convert to data URLs to ensure proper format
      const [resA, resB] = await Promise.all([
        fetch(myGooseImg),
        fetch(match.goose_img),
      ]);
      const [blobA, blobB] = await Promise.all([resA.blob(), resB.blob()]);
      function blobToDataUrl(blob: Blob): Promise<string> {
        return new Promise((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(reader.result as string);
          reader.onerror = reject;
          reader.readAsDataURL(blob);
        });
      }
      const [parentA, parentB] = await Promise.all([blobToDataUrl(blobA), blobToDataUrl(blobB)]);

      const res = await fetch("/api/make-kid", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ parentA, parentB }),
      });
      const data = await res.json();
      if (!res.ok) { setKidError(data.error ?? "Failed to make kid"); return; }
      setKidUrl(data.imageDataUrl);
    } catch (err) {
      setKidError(String(err));
    } finally {
      setKidLoading(false);
    }
  }

  async function removeMatch(matchId: string) {
    if (!myUserId) return;
    setRemoving(matchId);
    const supabase = createClient();
    await supabase.rpc("remove_match", { p_user_id: myUserId, p_match_id: matchId });

    const [outgoing, incoming] = await Promise.all([
      supabase.from("swipes").delete().eq("swiper_id", myUserId).eq("swiped_id", matchId),
      supabase.from("swipes").delete().eq("swiper_id", matchId).eq("swiped_id", myUserId),
    ]);
    if (outgoing.error) console.error("swipes delete (you → them):", outgoing.error);
    if (incoming.error) console.error("swipes delete (them → you):", incoming.error);

    setMatches((prev) => prev.filter((m) => m.user_id !== matchId));
    if (selected?.user_id === matchId) setSelected(null);
    setRemoving(null);
  }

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
            <motion.span className="text-7xl" animate={{ rotate: [0, -10, 10, 0] }} transition={{ duration: 2, repeat: Infinity }}>
              🪿
            </motion.span>
            <p className="font-bold text-2xl" style={{ fontFamily: "var(--font-lilita)", color: "#ff1f7d" }}>No matches yet.</p>
            <p className="text-dark/60 font-semibold">Go honk at some geese.</p>
            <GooseButton onClick={() => router.push("/matches")}>Start Swiping →</GooseButton>
          </motion.div>
        ) : (
          <>
            <p className="text-sm font-bold text-dark/50 self-start">
              {matches.length} goose{matches.length !== 1 ? "es" : ""} in your flock
            </p>
            {matches.map((match, i) => (
              <motion.div
                key={match.user_id}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.08, type: "spring", stiffness: 260, damping: 20 }}
                className="w-full flex items-center gap-4 p-4 rounded-2xl"
                style={{
                  background: CARD_COLORS[i % CARD_COLORS.length],
                  border: "3px solid #1a1a1a",
                  boxShadow: "5px 5px 0 #1a1a1a",
                }}
              >
                {/* Avatar */}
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
                  <p className="font-bold text-lg text-dark truncate">{match.name ?? "Unnamed Goose"}</p>
                  <p className="text-sm text-dark/50 font-medium">{match.personality?.vibe ?? "Mystery goose"}</p>
                </div>

                {/* Actions */}
                <div className="flex gap-2 flex-shrink-0">
                  <motion.button
                    whileTap={{ scale: 0.88 }}
                    onClick={() => { setSelected(match); setKidUrl(null); setKidError(null); }}
                    className="w-10 h-10 rounded-xl flex items-center justify-center font-bold text-lg cursor-pointer"
                    style={{ background: "#ffe600", border: "2.5px solid #1a1a1a", boxShadow: "2px 2px 0 #1a1a1a" }}
                  >
                    →
                  </motion.button>
                  <motion.button
                    whileTap={{ scale: 0.88 }}
                    onClick={() => removeMatch(match.user_id)}
                    disabled={removing === match.user_id}
                    className="w-10 h-10 rounded-xl flex items-center justify-center text-lg cursor-pointer"
                    style={{ background: "#ff1f7d", border: "2.5px solid #1a1a1a", boxShadow: "2px 2px 0 #1a1a1a", opacity: removing === match.user_id ? 0.5 : 1 }}
                  >
                    🗑️
                  </motion.button>
                </div>
              </motion.div>
            ))}
          </>
        )}

        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.3 }} className="flex gap-3 mt-2">
          <GooseButton variant="secondary" onClick={() => router.push("/profile")}>← Profile</GooseButton>
          <GooseButton onClick={() => router.push("/matches")}>Keep Swiping →</GooseButton>
        </motion.div>
      </div>

      {/* Profile drawer */}
      <AnimatePresence>
        {selected && (
          <>
            {/* Backdrop */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setSelected(null)}
              className="fixed inset-0 z-40"
              style={{ background: "rgba(0,0,0,0.5)" }}
            />

            {/* Sheet */}
            <motion.div
              initial={{ y: "100%" }}
              animate={{ y: 0 }}
              exit={{ y: "100%" }}
              transition={{ type: "spring", stiffness: 300, damping: 30 }}
              className="fixed bottom-0 left-0 right-0 z-50 rounded-t-3xl flex flex-col max-h-[85vh] overflow-y-auto"
              style={{ background: "#fffbee", border: "3px solid #1a1a1a", borderBottom: "none" }}
            >
              {/* Drag handle */}
              <div className="flex justify-center pt-3 pb-1">
                <div className="w-12 h-1.5 rounded-full" style={{ background: "#1a1a1a" }} />
              </div>

              <div className="flex flex-col items-center gap-5 px-6 pb-10 pt-4">
                {/* Goose image */}
                <div
                  className="w-40 h-40 rounded-2xl overflow-hidden flex items-center justify-center"
                  style={{ border: "3px solid #1a1a1a", background: "#ccf5ff" }}
                >
                  {selected.goose_img
                    // eslint-disable-next-line @next/next/no-img-element
                    ? <img src={selected.goose_img} alt={selected.name ?? "goose"} className="w-full h-full object-cover" />
                    : <GooseSVG size={100} />
                  }
                </div>

                {/* Name */}
                <h2
                  className="text-4xl text-center"
                  style={{ fontFamily: "var(--font-lilita), Impact, sans-serif", color: "#c04bff", WebkitTextStroke: "1.5px #1a1a1a" }}
                >
                  {selected.name ?? "Unnamed Goose"}
                </h2>

                {/* Vibe */}
                {selected.personality?.vibe && (
                  <p className="text-center text-dark/70 font-medium italic text-sm">
                    &ldquo;{selected.personality.vibe}&rdquo;
                  </p>
                )}

                {/* Personality traits */}
                {selected.personality?.personalityTraits?.length ? (
                  <div className="w-full">
                    <p className="font-bold text-xs uppercase tracking-wide text-dark/50 mb-2">Personality</p>
                    <div className="flex flex-wrap gap-2">
                      {selected.personality.personalityTraits.map((t, i) => (
                        <span key={t} className="px-3 py-1 text-sm font-bold text-dark rounded-full"
                          style={{ background: INTEREST_COLORS[i % INTEREST_COLORS.length], border: "2px solid #1a1a1a" }}>
                          {t}
                        </span>
                      ))}
                    </div>
                  </div>
                ) : null}

                {/* Interests */}
                {selected.personality?.interests?.length ? (
                  <div className="w-full">
                    <p className="font-bold text-xs uppercase tracking-wide text-dark/50 mb-2">Interests</p>
                    <div className="flex flex-wrap gap-2">
                      {selected.personality.interests.map((interest, i) => (
                        <span key={interest} className="px-3 py-1.5 text-sm font-bold text-dark rounded-full"
                          style={{ background: INTEREST_COLORS[i % INTEREST_COLORS.length], border: "2.5px solid #1a1a1a", boxShadow: "2px 2px 0 #1a1a1a" }}>
                          {interest}
                        </span>
                      ))}
                    </div>
                  </div>
                ) : null}

                {/* Make Kid */}
                <div className="w-full flex flex-col items-center gap-3">
                  <motion.button
                    whileTap={{ scale: 0.94 }}
                    onClick={() => makeKid(selected)}
                    disabled={kidLoading}
                    className="w-full py-3 rounded-2xl font-bold text-dark text-base cursor-pointer"
                    style={{ background: "#ff1f7d", border: "3px solid #1a1a1a", boxShadow: "4px 4px 0 #1a1a1a", color: "white", opacity: kidLoading ? 0.7 : 1 }}
                  >
                    {kidLoading ? "Hatching..." : "🥚 Make a Kid"}
                  </motion.button>

                  {kidLoading && (
                    <div className="flex flex-col items-center gap-1">
                      <motion.div
                        animate={{ rotate: 360 }}
                        transition={{ duration: 1, repeat: Infinity, ease: "linear" }}
                        className="text-3xl"
                      >🪿</motion.div>
                      <p className="text-xs font-bold text-dark/50 animate-pulse">Consulting the stork...</p>
                    </div>
                  )}

                  {kidError && (
                    <p className="text-xs font-semibold text-red-500 text-center">{kidError}</p>
                  )}

                  {kidUrl && (
                    <motion.div
                      initial={{ opacity: 0, scale: 0.8 }}
                      animate={{ opacity: 1, scale: 1 }}
                      transition={{ type: "spring", stiffness: 260, damping: 18 }}
                      className="flex flex-col items-center gap-2 w-full"
                    >
                      <p className="font-bold text-sm text-dark">🐣 Your baby goose!</p>
                      <div
                        className="w-48 h-48 rounded-2xl overflow-hidden"
                        style={{ border: "3px solid #1a1a1a", boxShadow: "4px 4px 0 #1a1a1a" }}
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={kidUrl} alt="Baby goose" className="w-full h-full object-cover" />
                      </div>
                      <a
                        href={kidUrl}
                        download="baby-goose.png"
                        className="text-xs font-bold underline cursor-pointer"
                        style={{ color: "#c04bff" }}
                      >
                        Save baby 💾
                      </a>
                    </motion.div>
                  )}
                </div>

                {/* Buttons */}
                <div className="flex gap-3 w-full">
                  <GooseButton
                    variant="secondary"
                    onClick={() => { removeMatch(selected.user_id); }}
                  >
                    🗑️ Remove
                  </GooseButton>
                  <GooseButton onClick={() => setSelected(null)}>
                    Close
                  </GooseButton>
                </div>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </main>
  );
}
