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
    <main className="min-h-screen flex items-center justify-center bg-goose-green p-6">
      {/* Floating geese in background */}
      <div className="absolute top-8 left-4 opacity-20">
        <GooseSVG size={60} />
      </div>
      <div className="absolute bottom-16 right-8 opacity-20">
        <GooseSVG size={80} />
      </div>
      <div className="absolute top-1/3 right-4 opacity-15">
        <GooseSVG size={50} bodyColor="#f5c842" />
      </div>

      <motion.div
        initial={{ opacity: 0, y: 30, scale: 0.95 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ type: "spring", stiffness: 200, damping: 20 }}
        className="relative bg-goose-white border-2 border-goose-dark rounded-3xl shadow-[6px_6px_0px_#2c2c1e] p-8 w-full max-w-sm"
      >
        {/* Goose with hat */}
        <div className="flex justify-center mb-2">
          <div className="relative">
            <GooseSVG size={90} />
            {/* Detective hat */}
            <div className="absolute -top-2 left-1/2 -translate-x-1/2 w-10 h-5 bg-goose-dark rounded-t-lg border border-goose-dark" />
            <div className="absolute top-2 left-1/2 -translate-x-1/2 w-14 h-2 bg-goose-dark rounded" />
          </div>
        </div>

        <h1 className="text-3xl font-bold text-goose-dark text-center mb-6">
          Who goes there? 🪿
        </h1>

        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <div className="flex flex-col gap-1">
            <label className="text-sm font-semibold text-goose-dark">Goose Name</label>
            <input
              type="text"
              value={username}
              onChange={(e) => { setUsername(e.target.value); setError(""); }}
              placeholder="Your goose name"
              className="px-4 py-3 border-2 border-goose-dark rounded-xl bg-white focus:outline-none focus:border-goose-blue focus:ring-2 focus:ring-goose-blue/30 transition-colors text-goose-dark placeholder:text-goose-dark/40"
            />
          </div>

          <div className="flex flex-col gap-1">
            <label className="text-sm font-semibold text-goose-dark">Secret Honk Code</label>
            <input
              type="password"
              value={password}
              onChange={(e) => { setPassword(e.target.value); setError(""); }}
              placeholder="Secret honk code"
              className="px-4 py-3 border-2 border-goose-dark rounded-xl bg-white focus:outline-none focus:border-goose-blue focus:ring-2 focus:ring-goose-blue/30 transition-colors text-goose-dark placeholder:text-goose-dark/40"
            />
          </div>

          {error && (
            <motion.p
              initial={{ opacity: 0, x: -4 }}
              animate={{ opacity: 1, x: 0 }}
              className="text-sm text-red-600 font-medium bg-red-50 border border-red-200 rounded-xl px-3 py-2"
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
