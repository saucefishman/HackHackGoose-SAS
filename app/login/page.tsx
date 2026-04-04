"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import GooseSVG from "@/components/GooseSVG";
import GooseButton from "@/components/GooseButton";

export default function LoginPage() {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!username.trim()) {
      setError("A goose has no name? Impossible.");
      return;
    }
    if (!password.trim()) {
      setError("Your secret honk code is empty. Suspicious.");
      return;
    }
    setError("");
    router.push("/form");
  };

  return (
    <main
      className="min-h-screen flex items-center justify-center p-6 relative overflow-hidden"
      style={{ background: "radial-gradient(ellipse at 50% 30%, #0f2418 0%, #080e0a 70%)" }}
    >
      {/* Faint background geese */}
      <div className="absolute top-10 left-6 opacity-[0.04] pointer-events-none">
        <GooseSVG size={100} bodyColor="#ede2cc" beakColor="#c9923a" />
      </div>
      <div className="absolute bottom-14 right-8 opacity-[0.06] pointer-events-none">
        <GooseSVG size={130} bodyColor="#ede2cc" beakColor="#c9923a" />
      </div>
      <div className="absolute top-1/2 right-6 -translate-y-1/2 opacity-[0.04] pointer-events-none">
        <GooseSVG size={80} bodyColor="#ede2cc" beakColor="#c9923a" />
      </div>

      <motion.div
        initial={{ opacity: 0, y: 24, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.6, ease: "easeOut" }}
        className="relative w-full max-w-sm bracket"
        style={{
          background: "var(--surface)",
          border: "1px solid rgba(201,146,58,0.35)",
          padding: "2.5rem 2rem",
        }}
      >
        {/* Corner bracket decoration */}
        <div className="absolute top-3 left-3 w-3 h-3" style={{ borderTop: "1px solid rgba(201,146,58,0.5)", borderLeft: "1px solid rgba(201,146,58,0.5)" }} />
        <div className="absolute top-3 right-3 w-3 h-3" style={{ borderTop: "1px solid rgba(201,146,58,0.5)", borderRight: "1px solid rgba(201,146,58,0.5)" }} />
        <div className="absolute bottom-3 left-3 w-3 h-3" style={{ borderBottom: "1px solid rgba(201,146,58,0.5)", borderLeft: "1px solid rgba(201,146,58,0.5)" }} />
        <div className="absolute bottom-3 right-3 w-3 h-3" style={{ borderBottom: "1px solid rgba(201,146,58,0.5)", borderRight: "1px solid rgba(201,146,58,0.5)" }} />

        {/* Header */}
        <div className="flex flex-col items-center gap-4 mb-8">
          <div className="relative">
            <div
              className="absolute inset-0 rounded-full blur-2xl -z-10"
              style={{ background: "radial-gradient(circle, rgba(201,146,58,0.2) 0%, transparent 70%)", transform: "scale(2)" }}
            />
            <GooseSVG size={72} bodyColor="#f0e2c0" beakColor="#c9923a" />
          </div>

          <div className="text-center">
            <p className="text-[10px] tracking-[0.45em] uppercase mb-2" style={{ color: "rgba(201,146,58,0.6)" }}>
              Credentials Required
            </p>
            <h1
              className="font-display italic font-bold"
              style={{ fontFamily: "var(--font-playfair), Georgia, serif", fontSize: "1.8rem", color: "#c9923a", lineHeight: 1.1 }}
            >
              Who Goes There?
            </h1>
          </div>
        </div>

        {/* Divider */}
        <div className="rule mb-7" />

        <form onSubmit={handleSubmit} className="flex flex-col gap-5">
          <div className="flex flex-col gap-1.5">
            <label className="text-[10px] tracking-[0.35em] uppercase" style={{ color: "rgba(201,146,58,0.7)" }}>
              Goose Name
            </label>
            <input
              type="text"
              value={username}
              onChange={(e) => { setUsername(e.target.value); setError(""); }}
              placeholder="your_goose_name"
              className="w-full px-3 py-2.5 text-sm rounded-none"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label className="text-[10px] tracking-[0.35em] uppercase" style={{ color: "rgba(201,146,58,0.7)" }}>
              Secret Honk Code
            </label>
            <input
              type="password"
              value={password}
              onChange={(e) => { setPassword(e.target.value); setError(""); }}
              placeholder="••••••••"
              className="w-full px-3 py-2.5 text-sm rounded-none"
            />
          </div>

          {error && (
            <motion.p
              initial={{ opacity: 0, x: -4 }}
              animate={{ opacity: 1, x: 0 }}
              className="text-xs px-3 py-2 text-sm"
              style={{
                background: "rgba(168, 74, 40, 0.12)",
                border: "1px solid rgba(168, 74, 40, 0.4)",
                color: "#e07a55",
              }}
            >
              {error}
            </motion.p>
          )}

          <div className="pt-2 flex justify-center">
            <GooseButton type="submit" size="lg">
              Honk Me In
            </GooseButton>
          </div>
        </form>
      </motion.div>
    </main>
  );
}
