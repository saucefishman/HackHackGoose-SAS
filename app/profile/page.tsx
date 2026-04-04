"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import GooseSVG from "@/components/GooseSVG";
import GooseButton from "@/components/GooseButton";
import HonkPlayer from "@/components/HonkPlayer";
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

  return (
    <main className="min-h-screen flex flex-col dot-bg" style={{ background: "#fffbee" }}>

      {/* Header band */}
      <div
        className="px-6 py-5 text-center"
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

      <div className="flex-1 flex flex-col items-center px-5 py-8 gap-6 max-w-lg mx-auto w-full">

        {/* Profile photo */}
        <motion.div
          initial={{ scale: 0.6, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ type: "spring", stiffness: 220, damping: 15 }}
          className="relative"
        >
          <div
            className="w-36 h-36 rounded-full overflow-hidden flex items-center justify-center"
            style={{ border: "5px solid #1a1a1a", boxShadow: "6px 6px 0 #ff1f7d, 12px 12px 0 #1a1a1a", background: "#ccf5ff" }}
          >
            {goosePortraitUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={goosePortraitUrl} alt="Your AI goose portrait" className="w-full h-full object-cover" />
            ) : (
              <GooseSVG size={100} bodyColor="#fffde0" beakColor="#ff6b00" />
            )}
          </div>
          {/* Badge */}
          <motion.div
            animate={{ rotate: [0, 10, -10, 0] }}
            transition={{ duration: 2, repeat: Infinity, delay: 1 }}
            className="absolute -bottom-2 -right-2 w-10 h-10 rounded-full flex items-center justify-center text-lg"
            style={{ background: "#ff1f7d", border: "3px solid #1a1a1a", boxShadow: "3px 3px 0 #1a1a1a" }}
          >
            🪿
          </motion.div>
        </motion.div>

        {/* Name */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.15 }}
          className="text-center w-full"
        >
          {editingName ? (
            <form
              onSubmit={(e) => { e.preventDefault(); saveName(name); }}
              className="flex flex-col items-center gap-3"
            >
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="What's your goose name?"
                autoFocus
                maxLength={40}
                className="text-center text-2xl w-full max-w-xs"
                style={{ fontFamily: "var(--font-lilita), Impact, sans-serif", color: "#c04bff" }}
              />
              <button
                type="submit"
                disabled={nameSaving || !name.trim()}
                className="text-sm font-bold px-5 py-2 rounded-xl cursor-pointer"
                style={{ background: "#c04bff", border: "2.5px solid #1a1a1a", boxShadow: "3px 3px 0 #1a1a1a", color: "white", opacity: nameSaving || !name.trim() ? 0.5 : 1 }}
              >
                {nameSaving ? "Saving..." : "Set My Goose Name 🪿"}
              </button>
            </form>
          ) : (
            <div className="flex items-center justify-center gap-2">
              <h2
                className="text-5xl"
                style={{ fontFamily: "var(--font-lilita), Impact, sans-serif", color: "#c04bff", WebkitTextStroke: "1.5px #1a1a1a" }}
              >
                {name}
              </h2>
              <button
                onClick={() => setEditingName(true)}
                className="text-lg cursor-pointer opacity-50 hover:opacity-100 transition-opacity"
                title="Edit name"
              >
                ✏️
              </button>
            </div>
          )}
        </motion.div>

        {/* Personality card */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.25 }}
          className="card-yellow rounded-2xl p-4 w-full"
          style={{ rotate: "0.8deg" } as React.CSSProperties}
        >
          <h3 className="font-bold text-dark mb-2 text-sm uppercase tracking-wide">🧠 Goose Personality</h3>
          {loading ? (
            <p className="text-dark/40 text-sm italic">Consulting the gay geese council...</p>
          ) : personality ? (
            <>
              <p className="text-dark/80 text-sm leading-relaxed font-medium mb-2">{personality.vibe}</p>
              <div className="flex flex-wrap gap-1.5 mt-2">
                {personality.personalityTraits.map((trait, i) => (
                  <span
                    key={trait}
                    className="px-2 py-0.5 text-xs font-bold text-dark rounded-full"
                    style={{ background: INTEREST_COLORS[i % INTEREST_COLORS.length], border: "2px solid #1a1a1a" }}
                  >
                    {trait}
                  </span>
                ))}
              </div>
            </>
          ) : (
            <p className="text-dark/80 text-sm leading-relaxed">
              A chaotic yet loveable goose. Fluent in honk.
            </p>
          )}
        </motion.div>

        {/* Interests */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.35 }}
          className="w-full"
        >
          <h3 className="font-bold text-dark mb-3 text-sm uppercase tracking-wide">🎯 Interests</h3>
          <div className="flex flex-wrap gap-2">
            {loading ? (
              <p className="text-dark/40 text-sm italic">Hatching your interests...</p>
            ) : personality?.interests?.length ? (
              personality.interests.map((interest, i) => (
                <motion.span
                  key={interest}
                  whileHover={{ scale: 1.08, rotate: -3 }}
                  className="px-3 py-1.5 text-sm font-bold text-dark rounded-full cursor-default"
                  style={{
                    background: INTEREST_COLORS[i % INTEREST_COLORS.length],
                    border: "2.5px solid #1a1a1a",
                    boxShadow: "3px 3px 0 #1a1a1a",
                  }}
                >
                  {interest}
                </motion.span>
              ))
            ) : (
              <p className="text-dark/40 text-sm italic">No interests found — try re-recording your honk.</p>
            )}
          </div>
        </motion.div>

        {/* Honk player */}
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.45 }}>
          <HonkPlayer audioUrl={audioUrl} label="Play My Honk 🔊" />
        </motion.div>

        {/* Nav buttons */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.55 }}
          className="flex gap-4 w-full justify-center flex-wrap"
        >
          <GooseButton variant="secondary" onClick={() => router.push("/form?redo=true")}>
            ↩ Redo
          </GooseButton>
          <GooseButton onClick={() => router.push("/matches")}>
            Find My Flock →
          </GooseButton>
          <GooseButton onClick={() => router.push("/messages")}>
            Honk Inbox 🪿
          </GooseButton>
        </motion.div>
      </div>
    </main>
  );
}
