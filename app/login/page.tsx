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
    sessionStorage.setItem("goose_username", username.trim());
    router.push("/form");
  };

  return (
    <main className="min-h-screen flex items-center justify-center p-6 relative overflow-hidden dot-bg" style={{ background: "#fffbee" }}>

      {/* Background blobs */}
      <div className="absolute top-0 left-0 w-52 h-52 rounded-full opacity-50 pointer-events-none" style={{ background: "#ff1f7d", filter: "blur(4px)", transform: "translate(-30%, -30%)" }} />
      <div className="absolute bottom-0 right-0 w-64 h-64 rounded-full opacity-50 pointer-events-none" style={{ background: "#00c8ff", filter: "blur(4px)", transform: "translate(30%, 30%)" }} />
      <div className="absolute top-1/2 left-0 w-32 h-32 rounded-full opacity-40 pointer-events-none" style={{ background: "#8aff3c", filter: "blur(2px)", transform: "translateX(-40%)" }} />
      <div className="absolute top-0 right-0 w-40 h-40 rounded-full opacity-40 pointer-events-none" style={{ background: "#ffe600", filter: "blur(2px)", transform: "translate(20%, -20%)" }} />

      {/* Floating background geese */}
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
        className="card relative w-full max-w-sm rounded-3xl p-8"
        style={{ rotate: "-1.5deg" } as React.CSSProperties}
      >
        {/* Goose + hat */}
        <div className="flex justify-center mb-4">
          <motion.div
            animate={{ y: [0, -8, 0] }}
            transition={{ duration: 2.2, repeat: Infinity, ease: "easeInOut" }}
            className="relative"
          >
            <GooseSVG size={90} bodyColor="#fffde0" beakColor="#ff6b00" />
            {/* Detective hat */}
            <div className="absolute -top-3 left-1/2 -translate-x-1/2 w-10 h-5 bg-dark rounded-t-lg border-2 border-dark" />
            <div className="absolute top-1 left-1/2 -translate-x-1/2 w-14 h-2.5 bg-dark rounded border border-dark" />
          </motion.div>
        </div>

        <h1
          className="text-4xl text-center mb-1"
          style={{ fontFamily: "var(--font-lilita), Impact, sans-serif", color: "#ff1f7d", WebkitTextStroke: "1.5px #1a1a1a" }}
        >
          Who Goes There?
        </h1>
        <p className="text-center text-dark/60 font-medium mb-6 text-sm">🕵️ Identify yourself, goose.</p>

        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <label className="font-bold text-sm text-dark">Goose Name 🪿</label>
            <input
              type="text"
              value={username}
              onChange={(e) => { setUsername(e.target.value); setError(""); }}
              placeholder="Your goose name"
              className="w-full"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label className="font-bold text-sm text-dark">Secret Honk Code 🔐</label>
            <input
              type="password"
              value={password}
              onChange={(e) => { setPassword(e.target.value); setError(""); }}
              placeholder="••••••••"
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
            <GooseButton type="submit" size="lg">
              HONK ME IN 🚪
            </GooseButton>
          </div>
        </form>
      </motion.div>
    </main>
  );
}
