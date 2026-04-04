"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import GooseSVG from "@/components/GooseSVG";
import GooseButton from "@/components/GooseButton";
import HonkPlayer from "@/components/HonkPlayer";
import SurvivalMeter from "@/components/SurvivalMeter";
import { createClient } from "@/lib/supabase/client";
import type { GoosePersonality } from "@/app/api/analyze-audio/route";

const INTEREST_COLORS = ["#ff1f7d", "#ff6b00", "#ffe600", "#8aff3c", "#00c8ff", "#c04bff"];

export default function ProfilePage() {
  const router = useRouter();
  const [goosePortraitUrl, setGoosePortraitUrl] = useState<string | null>(null);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [personality, setPersonality] = useState<GoosePersonality | null>(null);
  const [loading, setLoading] = useState(true);
  const [name, setName] = useState("");
  const [editingName, setEditingName] = useState(false);
  const [nameSaving, setNameSaving] = useState(false);
  const [userId, setUserId] = useState<string | null>(null);

  useEffect(() => {
    async function fetchProfile() {
      const supabase = createClient();
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) { setLoading(false); return; }

      setUserId(user.id);

      const { data, error } = await supabase
        .from("profiles")
        .select("personality, goose_img, audio_url, name")
        .eq("user_id", user.id)
        .single();

      if (error) {
        console.error("Failed to fetch profile:", error.message);
      } else if (data) {
        if (data.personality) setPersonality(data.personality as GoosePersonality);
        if (data.goose_img) setGoosePortraitUrl(data.goose_img);
        if (data.audio_url) setAudioUrl(data.audio_url);
        if (data.name) setName(data.name);
        else setEditingName(true);
      }
      setLoading(false);
    }

    fetchProfile();
  }, []);

  const saveName = async (value: string) => {
    const trimmed = value.trim();
    if (!trimmed || !userId) return;
    setNameSaving(true);
    const supabase = createClient();
    await supabase.from("profiles").update({ name: trimmed }).eq("user_id", userId);
    setName(trimmed);
    setEditingName(false);
    setNameSaving(false);
  };

  if (loading) {
    return (
      <main className="min-h-screen flex flex-col items-center justify-center dot-bg" style={{ background: "#fffbee" }}>
        <motion.div
          animate={{ rotate: [0, -15, 15, 0], y: [0, -12, 0] }}
          transition={{ duration: 1.6, repeat: Infinity, ease: "easeInOut" }}
          className="text-7xl mb-4"
        >
          🪿
        </motion.div>
        <motion.p
          animate={{ opacity: [0.4, 1, 0.4] }}
          transition={{ duration: 1.2, repeat: Infinity }}
          className="font-bold text-xl"
          style={{ fontFamily: "var(--font-lilita), Impact, sans-serif", color: "#c04bff" }}
        >
          Fetching your goose...
        </motion.p>
      </main>
    );
  }

  return (
    <main className="noise-bg min-h-screen flex flex-col relative overflow-hidden" style={{ background: "#fffbee" }}>
      {/* Background blobs */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden -z-0">
        <div className="absolute -top-24 -left-24 w-96 h-96 rounded-full opacity-25" style={{ background: "#c04bff", filter: "blur(60px)" }} />
        <div className="absolute -top-12 -right-20 w-80 h-80 rounded-full opacity-25" style={{ background: "#ff1f7d", filter: "blur(50px)" }} />
        <div className="absolute top-1/2 -left-32 w-72 h-72 rounded-full opacity-20" style={{ background: "#00c8ff", filter: "blur(55px)" }} />
        <div className="absolute bottom-0 right-0 w-96 h-96 rounded-full opacity-20" style={{ background: "#8aff3c", filter: "blur(60px)" }} />
        <div className="absolute bottom-1/3 left-1/3 w-64 h-64 rounded-full opacity-15" style={{ background: "#ffe600", filter: "blur(40px)" }} />
        <div className="absolute inset-0 opacity-[0.04]" style={{
          backgroundImage: "repeating-linear-gradient(45deg, #1a1a1a 0px, #1a1a1a 1px, transparent 1px, transparent 18px)",
        }} />
        <div className="absolute inset-0 dot-bg opacity-30" />
      </div>

      {/* Header band */}
      <div
        className="px-6 py-5 text-center relative z-10"
        style={{ background: "#ffe600", borderBottom: "4px solid #1a1a1a" }}
      >
        <h1
          className="text-4xl"
          style={{ fontFamily: "var(--font-lilita), Impact, sans-serif", color: "#1a1a1a" }}
        >
          Your Goose Profile 🪿
        </h1>
        <p className="text-dark/70 font-semibold mt-0.5">Congratulations. You are now officially a goose.</p>
      </div>

      {/* Two-column body */}
      <div className="flex-1 flex flex-col md:flex-row max-w-5xl mx-auto w-full relative z-10">

        {/* ── Left: profile info ── */}
        <div className="flex-1 flex flex-col gap-6 px-6 py-8 md:border-r-2" style={{ borderColor: "rgba(26,26,26,0.1)" }}>

          {/* Portrait + name side by side */}
          <div className="flex items-center gap-5">
            <motion.div
              initial={{ scale: 0.6, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ type: "spring", stiffness: 220, damping: 15 }}
              className="relative shrink-0"
            >
              <div
                className="w-28 h-28 rounded-full overflow-hidden flex items-center justify-center"
                style={{ border: "4px solid #1a1a1a", boxShadow: "5px 5px 0 #ff1f7d, 9px 9px 0 #1a1a1a", background: "#ccf5ff" }}
              >
                {goosePortraitUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={goosePortraitUrl} alt="Your AI goose portrait" className="w-full h-full object-cover" />
                ) : (
                  <GooseSVG size={80} bodyColor="#fffde0" beakColor="#ff6b00" />
                )}
              </div>
              <motion.div
                animate={{ rotate: [0, 10, -10, 0] }}
                transition={{ duration: 2, repeat: Infinity, delay: 1 }}
                className="absolute -bottom-1 -right-1 w-8 h-8 rounded-full flex items-center justify-center text-sm"
                style={{ background: "#ff1f7d", border: "2.5px solid #1a1a1a", boxShadow: "2px 2px 0 #1a1a1a" }}
              >
                🪿
              </motion.div>
            </motion.div>

            <motion.div initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.15 }} className="min-w-0">
              {editingName ? (
                <div className="flex flex-col gap-1">
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    onBlur={() => saveName(name)}
                    onKeyDown={(e) => { if (e.key === "Enter") e.currentTarget.blur(); }}
                    placeholder="Your goose name?"
                    autoFocus
                    maxLength={40}
                    className="text-2xl w-full"
                    style={{ fontFamily: "var(--font-lilita), Impact, sans-serif", color: "#c04bff" }}
                  />
                  <p className="text-xs text-dark/40 font-medium">
                    {nameSaving ? "Saving..." : "Enter or click away to save"}
                  </p>
                </div>
              ) : (
                <div className="flex items-center gap-2 flex-wrap">
                  <h2
                    className="text-4xl leading-none"
                    style={{ fontFamily: "var(--font-lilita), Impact, sans-serif", color: "#c04bff", WebkitTextStroke: "1.5px #1a1a1a" }}
                  >
                    {name}
                  </h2>
                  <button
                    onClick={() => setEditingName(true)}
                    className="text-base cursor-pointer opacity-40 hover:opacity-100 transition-opacity"
                    title="Edit name"
                  >
                    ✏️
                  </button>
                </div>
              )}
            </motion.div>
          </div>

          {/* Personality card */}
          <motion.div
            initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }}
            className="card-yellow rounded-2xl p-4"
            style={{ rotate: "0.8deg" } as React.CSSProperties}
          >
            <h3 className="font-bold text-dark mb-2 text-sm uppercase tracking-wide">🧠 Goose Personality</h3>
            {personality ? (
              <>
                <p className="text-dark/80 text-sm leading-relaxed font-medium mb-2">{personality.vibe}</p>
                <div className="flex flex-wrap gap-1.5 mt-2">
                  {personality.personalityTraits.map((trait, i) => (
                    <span key={trait} className="px-2 py-0.5 text-xs font-bold text-dark rounded-full"
                      style={{ background: INTEREST_COLORS[i % INTEREST_COLORS.length], border: "2px solid #1a1a1a" }}>
                      {trait}
                    </span>
                  ))}
                </div>
              </>
            ) : (
              <p className="text-dark/80 text-sm leading-relaxed">A chaotic yet loveable goose. Fluent in honk.</p>
            )}
          </motion.div>

          {/* Interests */}
          <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }}>
            <h3 className="font-bold text-dark mb-3 text-sm uppercase tracking-wide">🎯 Interests</h3>
            <div className="flex flex-wrap gap-2">
              {personality?.interests?.length ? (
                personality.interests.map((interest, i) => (
                  <motion.span key={interest} whileHover={{ scale: 1.08, rotate: -3 }}
                    className="px-3 py-1.5 text-sm font-bold text-dark rounded-full cursor-default"
                    style={{ background: INTEREST_COLORS[i % INTEREST_COLORS.length], border: "2.5px solid #1a1a1a", boxShadow: "3px 3px 0 #1a1a1a" }}>
                    {interest}
                  </motion.span>
                ))
              ) : (
                <p className="text-dark/40 text-sm italic">No interests found — try re-recording your honk.</p>
              )}
            </div>
          </motion.div>

          {/* Survival meter */}
          {personality && <SurvivalMeter personality={personality} />}
        </div>

        {/* ── Right: actions ── */}
        <motion.div
          initial={{ opacity: 0, x: 12 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.25 }}
          className="md:w-64 shrink-0 flex flex-col gap-3 px-6 py-8"
        >
          <HonkPlayer audioUrl={audioUrl} label="Play My Honk 🔊" />
          <div className="w-full h-px my-1" style={{ background: "rgba(26,26,26,0.1)" }} />
          <GooseButton onClick={() => router.push("/matches")} className="w-full justify-center">
            Find Matches 🪿
          </GooseButton>
          <GooseButton onClick={() => router.push("/flock")} className="w-full justify-center">
            My Liked Geese 💚
          </GooseButton>
          <GooseButton onClick={() => router.push("/messages")} className="w-full justify-center">
            Messages 💬
          </GooseButton>
          <div className="flex-1" />
          <GooseButton variant="secondary" onClick={() => router.push("/form?redo=true")} className="w-full justify-center">
            ↩ Redo My Goose
          </GooseButton>
          <GooseButton onClick={() => router.push("/simulation")}
            style={{ background: "#c04bff", borderColor: "#1a1a1a", color: "white" } as React.CSSProperties}
          >
            Enter the Simulation 🪿
          </GooseButton>
        </motion.div>
      </div>
    </main>
  );
}
