"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import GooseSVG from "@/components/GooseSVG";
import GooseButton from "@/components/GooseButton";
import { createClient } from "@/lib/supabase/client";

export default function LoginPage() {
  const router = useRouter();
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [signedUp, setSignedUp] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    const supabase = createClient();

    if (mode === "signin") {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) {
        setError(error.message);
      } else {
        router.push("/form");
        router.refresh();
      }
    } else {
      const { error } = await supabase.auth.signUp({ email, password });
      if (error) {
        setError(error.message);
      } else {
        setSignedUp(true);
      }
    }

    setLoading(false);
  };

  return (
    <main className="min-h-screen flex items-center justify-center p-6 relative overflow-hidden dot-bg" style={{ background: "#fffbee" }}>

      {/* Background blobs */}
      <div className="absolute top-0 left-0 w-52 h-52 rounded-full opacity-50 pointer-events-none" style={{ background: "#ff1f7d", filter: "blur(4px)", transform: "translate(-30%, -30%)" }} />
      <div className="absolute bottom-0 right-0 w-64 h-64 rounded-full opacity-50 pointer-events-none" style={{ background: "#00c8ff", filter: "blur(4px)", transform: "translate(30%, 30%)" }} />
      <div className="absolute top-1/2 left-0 w-32 h-32 rounded-full opacity-40 pointer-events-none" style={{ background: "#8aff3c", filter: "blur(2px)", transform: "translateX(-40%)" }} />
      <div className="absolute top-0 right-0 w-40 h-40 rounded-full opacity-40 pointer-events-none" style={{ background: "#ffe600", filter: "blur(2px)", transform: "translate(20%, -20%)" }} />

      {/* Floating geese */}
      <motion.div
        className="absolute top-8 left-6 opacity-15 pointer-events-none"
        animate={{ rotate: [0, 8, 0], y: [0, -8, 0] }}
        transition={{ duration: 4, repeat: Infinity }}
      >
        <GooseSVG size={80} bodyColor="#ff1f7d" beakColor="#ff6b00" />
      </motion.div>
      <motion.div
        className="absolute bottom-12 right-8 opacity-15 pointer-events-none"
        animate={{ rotate: [0, -6, 0], y: [0, 10, 0] }}
        transition={{ duration: 3.5, repeat: Infinity, delay: 0.5 }}
      >
        <GooseSVG size={100} bodyColor="#00c8ff" beakColor="#c04bff" />
      </motion.div>

      <motion.div
        initial={{ opacity: 0, y: 30, scale: 0.9 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ type: "spring", stiffness: 260, damping: 18 }}
        className="relative w-full max-w-sm rounded-3xl p-8"
        style={{ background: "#fff8b0", border: "3px solid #1a1a1a", boxShadow: "6px 6px 0px #1a1a1a", rotate: "-1.5deg" } as React.CSSProperties}
      >
        {/* Goose + hat */}
        <div className="flex justify-center mb-4">
          <motion.div
            animate={{ y: [0, -8, 0] }}
            transition={{ duration: 2.2, repeat: Infinity, ease: "easeInOut" }}
            className="relative"
          >
            <GooseSVG size={90} bodyColor="#fffde0" beakColor="#ff6b00" />
            <div className="absolute -top-3 left-1/2 -translate-x-1/2 w-10 h-5 bg-dark rounded-t-lg border-2 border-dark" style={{ background: "#1a1a1a" }} />
            <div className="absolute top-1 left-1/2 -translate-x-1/2 w-14 h-2.5 rounded border border-dark" style={{ background: "#1a1a1a" }} />
          </motion.div>
        </div>

        <h1
          className="text-4xl text-center mb-1"
          style={{ fontFamily: "var(--font-lilita), Impact, sans-serif", color: "#ff1f7d", WebkitTextStroke: "1.5px #1a1a1a" }}
        >
          {mode === "signin" ? "Who Goes There?" : "Join the Flock!"}
        </h1>
        <p className="text-center text-dark/60 font-medium mb-6 text-sm">
          {mode === "signin" ? "🕵️ Identify yourself, goose." : "🪿 Create your goose account."}
        </p>

        <AnimatePresence mode="wait">
          {signedUp ? (
            <motion.div
              key="confirmed"
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              className="text-center flex flex-col items-center gap-3 py-4"
            >
              <span className="text-5xl">📬</span>
              <p className="font-bold text-lg text-dark">Check your email!</p>
              <p className="text-sm text-dark/60 font-medium">
                We sent a confirmation link. Click it to activate your goose account.
              </p>
              <button
                onClick={() => { setSignedUp(false); setMode("signin"); }}
                className="text-sm font-bold underline cursor-pointer mt-2"
                style={{ color: "#ff1f7d" }}
              >
                Back to sign in
              </button>
            </motion.div>
          ) : (
            <motion.form
              key="form"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onSubmit={handleSubmit}
              className="flex flex-col gap-4"
            >
              <div className="flex flex-col gap-1.5">
                <label className="font-bold text-sm text-dark">Goose Email 📧</label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => { setEmail(e.target.value); setError(""); }}
                  placeholder="goose@pond.com"
                  required
                  className="w-full"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="font-bold text-sm text-dark">Password</label>
                <input
                  type="password"
                  value={password}
                  onChange={(e) => { setPassword(e.target.value); setError(""); }}
                  placeholder="••••••••"
                  required
                  minLength={6}
                  className="w-full"
                />
              </div>

              {error && (
                <motion.p
                  initial={{ opacity: 0, x: -6 }}
                  animate={{ opacity: 1, x: 0 }}
                  className="text-sm font-semibold px-3 py-2 rounded-xl"
                  style={{ background: "#ffd6d6", border: "2px solid #ff3838", color: "#cc0000" }}
                >
                  🪿 {error}
                </motion.p>
              )}

              <div className="flex justify-center mt-2">
                <GooseButton type="submit" size="lg" disabled={loading}>
                  {loading ? "Honking..." : mode === "signin" ? "HONK ME IN 🚪" : "CREATE ACCOUNT 🪿"}
                </GooseButton>
              </div>

              <p className="text-center text-sm text-dark/60 font-medium mt-1">
                {mode === "signin" ? "New goose?" : "Already a goose?"}{" "}
                <button
                  type="button"
                  onClick={() => { setMode(mode === "signin" ? "signup" : "signin"); setError(""); }}
                  className="font-bold underline cursor-pointer"
                  style={{ color: "#ff1f7d" }}
                >
                  {mode === "signin" ? "Sign up" : "Sign in"}
                </button>
              </p>
            </motion.form>
          )}
        </AnimatePresence>
      </motion.div>
    </main>
  );
}
