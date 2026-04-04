"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import GooseDanceLoader from "@/components/GooseDanceLoader";
import { createClient } from "@/lib/supabase/client";
import { uploadPortrait } from "@/utils/supabase";

const messages = [
  "Counting your feathers...",
  "Locating your honk...",
  "Applying beak...",
  "Fluffing your tail...",
  "Calibrating waddle...",
  "Reading your honk energy...",
  "Consulting the gay geese council...",
  "We're generating your goose profile now...",
];

const STRIPE_COLORS = ["#ff1f7d", "#ffe600", "#8aff3c", "#00c8ff", "#c04bff", "#ff6b00"];

/** How long each status line stays visible before advancing */
const MESSAGE_ROTATE_MS = 3500;

/** Flip to `true` to skip redirect and stay on this screen (loader QA). Or set `NEXT_PUBLIC_DEBUG_STAY_ON_HATCHING=true` in `.env.local`. */
const DEBUG_STAY_ON_HATCHING_MANUAL = false;
const DEBUG_STAY_ON_HATCHING =
  DEBUG_STAY_ON_HATCHING_MANUAL ||
  process.env.NEXT_PUBLIC_DEBUG_STAY_ON_HATCHING === "true";

/** Read recorded audio from blob URLs in sessionStorage (try raw honk, then goosified). */
async function blobFromSessionAudioUrls(): Promise<Blob | null> {
  const urls = [sessionStorage.getItem("goose_audio_raw"), sessionStorage.getItem("goose_audio")].filter(
    (u): u is string => Boolean(u),
  );
  for (const url of urls) {
    try {
      const res = await fetch(url);
      if (!res.ok) continue;
      return await res.blob();
    } catch (e) {
      console.warn("Could not read audio from session URL:", e);
    }
  }
  return null;
}

export default function HatchingPage() {
  const router = useRouter();
  const [messageIndex, setMessageIndex] = useState(0);
  const [stripeOffset, setStripeOffset] = useState(0);

  useEffect(() => {
    const interval = setInterval(() => {
      setMessageIndex((i) => (i + 1) % messages.length);
    }, MESSAGE_ROTATE_MS);

    const stripeInterval = setInterval(() => {
      setStripeOffset((o) => (o + 1) % 60);
    }, 30);

    async function analyzeAndNavigate() {
      try {
        const photoDataUrl = sessionStorage.getItem("goose_photo") ?? "";

        const supabase = createClient();
        const { data: { session } } = await supabase.auth.getSession();
        const accessToken = session?.access_token ?? "";
        const userId = session?.user?.id ?? null;

        // Run audio analysis and portrait generation in parallel
        const [audioResult, portraitResult] = await Promise.allSettled([
          // Audio analysis
          (async () => {
            const audioBlob = await blobFromSessionAudioUrls();
            if (!audioBlob) return null;
            const formData = new FormData();
            formData.append("audio", audioBlob, "honk.webm");
            formData.append("accessToken", accessToken);
            const res = await fetch("/api/analyze-audio", { method: "POST", body: formData });
            if (!res.ok) {
              const body = await res.json().catch(() => ({}));
              console.error("Audio analysis failed:", body.error, body.detail);
              return null;
            }
            const { personality } = await res.json();
            sessionStorage.setItem("goose_personality", JSON.stringify(personality));
            return personality;
          })(),
          // Portrait generation
          (async () => {
            if (!photoDataUrl) return null;
            const res = await fetch("/api/goose-portrait", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ image: photoDataUrl }),
            });
            if (!res.ok) {
              console.error("Portrait generation failed:", res.status);
              return null;
            }
            const data = await res.json();
            if (!data.imageDataUrl) return null;
            sessionStorage.setItem("goose_portrait", data.imageDataUrl);
            // Upload portrait to storage and save to DB
            if (userId) {
              const storageUrl = await uploadPortrait(data.imageDataUrl, userId);
              const supabaseClient = createClient();
              await supabaseClient
                .from("profiles")
                .update({ goose_img: storageUrl })
                .eq("user_id", userId);
            }
            return data.imageDataUrl;
          })(),
        ]);

        if (audioResult.status === "rejected") console.error("Audio task error:", audioResult.reason);
        if (portraitResult.status === "rejected") console.error("Portrait task error:", portraitResult.reason);
      } catch (err) {
        console.error("Hatching error:", err);
      } finally {
        if (DEBUG_STAY_ON_HATCHING) {
          console.info("[hatching] DEBUG_STAY_ON_HATCHING: staying on loading screen");
        } else {
          clearInterval(interval);
          router.push("/profile");
        }
      }
    }

    analyzeAndNavigate();

    return () => {
      clearInterval(interval);
      clearInterval(stripeInterval);
    };
  }, [router]);

  return (
    <main
      className="min-h-screen flex flex-col items-stretch justify-center gap-10 px-6 overflow-x-hidden relative"
      style={{ background: "#fffbee" }}
    >
      {DEBUG_STAY_ON_HATCHING ? (
        <div
          className="fixed top-3 left-1/2 z-[100] -translate-x-1/2 px-4 py-2 rounded-full text-xs font-bold text-dark whitespace-nowrap"
          style={{
            background: "#8aff3c",
            border: "2px solid #1a1a1a",
            boxShadow: "3px 3px 0 #1a1a1a",
          }}
          role="status"
        >
          Debug: staying on loading screen
        </div>
      ) : null}
      {/* Animated candy-stripe background */}
      <div
        className="absolute inset-0 pointer-events-none opacity-20"
        style={{
          backgroundImage: `repeating-linear-gradient(
            45deg,
            #ff1f7d 0px,
            #ff1f7d 10px,
            #ffe600 10px,
            #ffe600 20px,
            #8aff3c 20px,
            #8aff3c 30px,
            #00c8ff 30px,
            #00c8ff 40px,
            #c04bff 40px,
            #c04bff 50px,
            #ff6b00 50px,
            #ff6b00 60px
          )`,
          backgroundPosition: `${stripeOffset}px ${stripeOffset}px`,
        }}
      />

      {/* Column: stretch so the goose strip can true full-bleed; inner blocks stay centered */}
      <div className="relative z-10 flex w-full min-w-0 max-w-full flex-col items-center gap-8 self-stretch">

        {/* Title */}
        <motion.h1
          initial={{ opacity: 0, y: -20, scale: 0.9 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ type: "spring", stiffness: 200 }}
          className="text-5xl md:text-6xl text-center"
          style={{ fontFamily: "var(--font-lilita), Impact, sans-serif", color: "#c04bff", WebkitTextStroke: "2px #1a1a1a" }}
        >
          Hatching Your Goose... 🥚
        </motion.h1>

        {/* Full-bleed white strip: breakout of px-6 using symmetric negative margins */}
        <div
          className="relative -mx-6 w-[calc(100%+3rem)] max-w-[100vw] shrink-0 overflow-x-hidden py-2"
          style={{
            background: "white",
            borderTop: "3px solid #1a1a1a",
            borderBottom: "3px solid #1a1a1a",
            boxShadow: "0 4px 0 rgba(26,26,26,0.08)",
          }}
        >
          <GooseDanceLoader />
        </div>

        {/* Status message */}
        <div className="h-12 flex items-center justify-center">
          <AnimatePresence mode="wait">
            <motion.div
              key={messageIndex}
              initial={{ opacity: 0, y: 10, scale: 0.9 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -10, scale: 0.9 }}
              transition={{ duration: 0.25 }}
              className="px-5 py-2.5 rounded-full font-bold text-lg text-dark text-center"
              style={{
                background: STRIPE_COLORS[messageIndex % STRIPE_COLORS.length],
                border: "3px solid #1a1a1a",
                boxShadow: "4px 4px 0 #1a1a1a",
              }}
            >
              {messages[messageIndex]}
            </motion.div>
          </AnimatePresence>
        </div>

        {/* Progress dots */}
        <div className="flex gap-3">
          {STRIPE_COLORS.map((color, i) => (
            <motion.div
              key={i}
              className="w-4 h-4 rounded-full"
              style={{ background: color, border: "2px solid #1a1a1a" }}
              animate={{ scale: [0.8, 1.4, 0.8], y: [0, -6, 0] }}
              transition={{ duration: 0.8, repeat: Infinity, delay: i * 0.13 }}
            />
          ))}
        </div>
      </div>
    </main>
  );
}
