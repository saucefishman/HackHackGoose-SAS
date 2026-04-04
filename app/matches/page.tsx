"use client";

import { useEffect, useState, useRef, useCallback } from "react";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence, useMotionValue, useTransform, animate } from "framer-motion";
import GooseSVG from "@/components/GooseSVG";
import GooseButton from "@/components/GooseButton";
import { createClient } from "@/lib/supabase/client";
import { SOUNDS } from "@/lib/sounds";

interface GooseProfile {
  user_id: string;
  goose_img: string | null;
  audio_url: string | null;
}

const HIDE_SWIPE_LEFT_VIDEO_KEY = "goose_hide_swipe_left_video";

function logSwipeLeftVideoError(media: HTMLVideoElement) {
  const err = media.error;
  const code = err?.code ?? -1;
  const label =
    code === 1
      ? "MEDIA_ERR_ABORTED"
      : code === 2
        ? "MEDIA_ERR_NETWORK (e.g. 404 — is the file in public/sounds/?)"
        : code === 3
          ? "MEDIA_ERR_DECODE"
          : code === 4
            ? "MEDIA_ERR_SRC_NOT_SUPPORTED (often wrong/missing codec — use H.264 + AAC in an .mp4 for browsers)"
            : "unknown";
  const src = media.currentSrc || media.src;
  console.error("[swipe_left clip]", label, "MediaError.code=", code, "src=", src);
}

export default function MatchesPage() {
  const router = useRouter();
  const [profiles, setProfiles] = useState<GooseProfile[]>([]);
  const [index, setIndex] = useState(0);
  const [loading, setLoading] = useState(true);
  const [myUserId, setMyUserId] = useState<string | null>(null);
  const [result, setResult] = useState<"like" | "pass" | null>(null);
  const [playing, setPlaying] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const swipeLeftVideoRef = useRef<HTMLVideoElement | null>(null);
  const fahhhPassAudioRef = useRef<HTMLAudioElement | null>(null);
  const [showPassVideo, setShowPassVideo] = useState(false);
  /** Bumps so `<video key=…>` remounts each pass; reused element stayed ended/paused and never refired `loadeddata`. */
  const [passClipMountKey, setPassClipMountKey] = useState(0);
  /** Set when `<video>` fires `onError` (e.g. missing `public/sounds/swipe_left.mp4`). */
  const [passClipLoadFailed, setPassClipLoadFailed] = useState(false);
  const [hidePassVideoForever, setHidePassVideoForever] = useState(false);

  const x = useMotionValue(0);
  const rotate = useTransform(x, [-200, 200], [-18, 18]);
  const likeOpacity = useTransform(x, [20, 100], [0, 1]);
  const passOpacity = useTransform(x, [-100, -20], [1, 0]);

  useEffect(() => {
    try {
      setHidePassVideoForever(localStorage.getItem(HIDE_SWIPE_LEFT_VIDEO_KEY) === "1");
    } catch {
      /* private mode / SSR */
    }
  }, []);

  useEffect(() => {
    async function load() {
      const supabase = createClient();
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) { router.push("/login"); return; }
      setMyUserId(user.id);

      // Get profiles of other users excluding self
      const { data, error } = await supabase
        .from("profiles")
        .select("user_id, goose_img, audio_url")
        .neq("user_id", user.id)
        .not("goose_img", "is", null);

      if (error) console.error("Failed to load profiles:", error.message);
      console.log("Loaded profiles:", data);
      setProfiles(data ?? []);
      setLoading(false);
    }
    load();
  }, [router]);

  const current = profiles[index] ?? null;

  function stopHonk() {
    const prev = audioRef.current;
    if (prev) { prev.src = ""; audioRef.current = null; }
    setPlaying(false);
  }

  /** If playback didn’t start (cache / timing), nudge — prefer unmuted for MP4 audio. */
  useEffect(() => {
    if (!showPassVideo || passClipLoadFailed) return;
    const t = window.setTimeout(() => {
      const v = swipeLeftVideoRef.current;
      if (!v || !v.paused) return;
      v.muted = false;
      void v.play().catch(() => {
        v.muted = true;
        void v.play().catch((err) => console.warn("swipe_left fallback play:", err));
      });
    }, 150);
    return () => clearTimeout(t);
  }, [showPassVideo, passClipMountKey, passClipLoadFailed]);

  function closePassVideoOverlay() {
    swipeLeftVideoRef.current?.pause();
    setShowPassVideo(false);
  }

  function skipPassVideoThisTime() {
    closePassVideoOverlay();
  }

  function neverShowPassVideoAgain() {
    try {
      localStorage.setItem(HIDE_SWIPE_LEFT_VIDEO_KEY, "1");
    } catch {
      /* ignore */
    }
    setHidePassVideoForever(true);
    closePassVideoOverlay();
  }

  const reenablePassVideoClip = useCallback(() => {
    try {
      localStorage.removeItem(HIDE_SWIPE_LEFT_VIDEO_KEY);
    } catch {
      /* ignore */
    }
    setHidePassVideoForever(false);
  }, []);

  function playFahhhPassSound() {
    try {
      if (!fahhhPassAudioRef.current) {
        fahhhPassAudioRef.current = new Audio();
      }
      const a = fahhhPassAudioRef.current;
      // Always set src so it stays correct after moving files or changing `lib/sounds.ts`
      // (a cached `Audio` from an old URL would otherwise keep 404ing).
      a.src = SOUNDS.fahhhSkip;
      a.currentTime = 0;
      void a.play().catch((err) => console.warn("FAHHH skip sound:", err));
    } catch (err) {
      console.warn("FAHHH skip sound:", err);
    }
  }

  async function swipe(direction: "like" | "pass") {
    if (!current || !myUserId) return;
    stopHonk();
    if (direction === "pass") {
      if (hidePassVideoForever) {
        playFahhhPassSound();
      } else {
        setPassClipLoadFailed(false);
        setPassClipMountKey((k) => k + 1);
        setShowPassVideo(true);
      }
    }
    setResult(direction);

    const supabase = createClient();

    if (direction === "like") {
      await supabase.from("likes").upsert({
        liker_id: myUserId,
        liked_id: current.user_id,
      }, { onConflict: "liker_id,liked_id" });

      await supabase.rpc("append_match", {
        p_user_id: myUserId,
        p_match_id: current.user_id,
      });
    }

    await animate(x, direction === "like" ? 500 : -500, { duration: 0.3 });
    x.set(0);
    setResult(null);
    setIndex((i) => i + 1);
  }

  async function toggleHonk() {
    if (playing) { stopHonk(); return; }
    if (!current?.audio_url) return;
    try {
      const blob = await fetch(current.audio_url).then((r) => r.blob());
      const objectUrl = URL.createObjectURL(new Blob([blob], { type: "audio/wav" }));
      const audio = new Audio(objectUrl);
      audio.onended = () => { URL.revokeObjectURL(objectUrl); setPlaying(false); };
      audioRef.current = audio;
      setPlaying(true);
      await audio.play();
    } catch (err) {
      console.error("Honk failed:", err);
      setPlaying(false);
    }
  }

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

  if (!current) {
    return (
      <main className="min-h-screen flex flex-col items-center justify-center gap-6 px-6" style={{ background: "#fffbee" }}>
        <motion.span
          className="text-7xl"
          animate={{ rotate: [0, -10, 10, 0] }}
          transition={{ duration: 2, repeat: Infinity }}
        >🪿</motion.span>
        <p className="font-bold text-2xl text-center" style={{ fontFamily: "var(--font-lilita)", color: "#ff1f7d" }}>
          The pond is empty.
        </p>
        <p className="text-dark/60 font-semibold">You&apos;ve seen every goose.</p>
        <GooseButton onClick={() => router.push("/profile")}>← Back to Profile</GooseButton>
      </main>
    );
  }

  return (
    <main className="min-h-screen flex flex-col dot-bg" style={{ background: "#fffbee" }}>
      <AnimatePresence>
        {showPassVideo ? (
          <motion.div
            key="pass-clip"
            role="dialog"
            aria-modal="true"
            aria-label="Swipe left clip"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
            className="fixed inset-0 z-[100] flex items-center justify-center bg-black/45 px-4 py-6"
            onClick={skipPassVideoThisTime}
          >
            <div
              className="flex w-full max-w-md flex-col items-center gap-4"
              onClick={(e) => e.stopPropagation()}
            >
              {passClipLoadFailed ? (
                <div
                  className="flex min-h-[200px] w-full max-h-[min(42vh,320px)] flex-col items-center justify-center gap-3 rounded-2xl border-[3px] border-[#1a1a1a] bg-[#1a1a1a] px-4 py-8 shadow-[8px_8px_0_#1a1a1a]"
                  role="alert"
                >
                  <span className="text-4xl" aria-hidden>
                    🎬
                  </span>
                  <p className="text-center text-sm font-bold text-white">
                    Clip file missing or won&apos;t load.
                  </p>
                  <p className="text-center text-xs font-medium text-white/75">
                    Add <code className="rounded bg-white/10 px-1.5 py-0.5">public/sounds/swipe_left.mp4</code> (H.264 + AAC recommended). If the
                    clip is off, pass uses <code className="rounded bg-white/10 px-1.5 py-0.5">FAHHH.mp3</code> only.
                  </p>
                </div>
              ) : (
                /* eslint-disable-next-line jsx-a11y/media-has-caption */
                <video
                  key={passClipMountKey}
                  ref={swipeLeftVideoRef}
                  src={SOUNDS.swipeLeft}
                  preload="auto"
                  playsInline
                  className="max-h-[min(42vh,320px)] w-full rounded-2xl border-[3px] border-[#1a1a1a] shadow-[8px_8px_0_#1a1a1a] bg-black"
                  onLoadedData={(e) => {
                    const v = e.currentTarget;
                    v.muted = false;
                    v.currentTime = 0;
                    void v.play().catch((err) => {
                      console.warn("swipe_left unmuted play blocked, muted + FAHHH:", err);
                      v.muted = true;
                      void v.play().catch((e2) => console.warn("swipe_left play:", e2));
                      playFahhhPassSound();
                    });
                  }}
                  onError={(e) => {
                    logSwipeLeftVideoError(e.currentTarget);
                    setPassClipLoadFailed(true);
                  }}
                  onEnded={closePassVideoOverlay}
                />
              )}
              <p className="text-center text-sm font-semibold text-white/90">
                Tap outside to skip · or use the buttons below
              </p>
              <div className="flex w-full flex-col gap-2 sm:flex-row sm:justify-center">
                <button
                  type="button"
                  onClick={skipPassVideoThisTime}
                  className="rounded-xl px-5 py-3 text-sm font-bold text-dark"
                  style={{
                    background: "#ffe600",
                    border: "3px solid #1a1a1a",
                    boxShadow: "4px 4px 0 #1a1a1a",
                  }}
                >
                  Skip (this time only)
                </button>
                <button
                  type="button"
                  onClick={neverShowPassVideoAgain}
                  className="rounded-xl px-5 py-3 text-sm font-bold"
                  style={{
                    background: "rgba(255,255,255,0.92)",
                    border: "3px solid #1a1a1a",
                    boxShadow: "4px 4px 0 #1a1a1a",
                    color: "#1a1a1a",
                  }}
                >
                  Don&apos;t show this video again
                </button>
              </div>
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>

      {/* Header */}
      <div
        className="px-6 py-5 text-center"
        style={{ background: "#c04bff", borderBottom: "4px solid #1a1a1a" }}
      >
        <h1
          className="text-4xl text-white"
          style={{ fontFamily: "var(--font-lilita), Impact, sans-serif", WebkitTextStroke: "1px #1a1a1a" }}
        >
          Find Your Flock 🪿
        </h1>
        <p className="text-white/80 font-semibold text-sm mt-0.5">
          {profiles.length - index} goose{profiles.length - index !== 1 ? "es" : ""} left in the pond
        </p>
        {hidePassVideoForever ? (
          <button
            type="button"
            onClick={reenablePassVideoClip}
            className="mt-2 text-xs font-bold underline text-white/95 hover:text-white"
          >
            Show pass clip again (video + FAHHH)
          </button>
        ) : null}
      </div>

      <div className="flex-1 flex flex-col items-center justify-center px-4 gap-6">

        {/* Swipe card */}
        <div className="relative w-full max-w-sm h-[480px] flex items-center justify-center">

          {/* Next card peeking behind */}
          {profiles[index + 1] && (
            <div
              className="absolute inset-0 rounded-3xl"
              style={{
                background: "#fff8b0",
                border: "3px solid #1a1a1a",
                transform: "scale(0.95) translateY(12px)",
                zIndex: 0,
              }}
            />
          )}

          {/* Current card */}
          <motion.div
            style={{ x, rotate, background: "white", border: "3px solid #1a1a1a", boxShadow: "6px 6px 0 #1a1a1a", zIndex: 1 }}
            drag="x"
            dragConstraints={{ left: 0, right: 0 }}
            dragElastic={0.9}
            onDragEnd={(_, info) => {
              if (info.offset.x > 100) swipe("like");
              else if (info.offset.x < -100) swipe("pass");
              else animate(x, 0, { type: "spring", stiffness: 300, damping: 25 });
            }}
            className="absolute inset-0 rounded-3xl flex flex-col overflow-hidden cursor-grab active:cursor-grabbing"
          >
            {/* Like / Pass overlays */}
            <motion.div
              style={{ opacity: likeOpacity, background: "#8aff3c", border: "3px solid #1a1a1a", rotate: "-12deg", zIndex: 10 }}
              className="absolute top-6 left-6 px-4 py-2 rounded-xl font-bold text-2xl"
            >
              HONK 🪿
            </motion.div>
            <motion.div
              style={{ opacity: passOpacity, background: "#ff1f7d", border: "3px solid #1a1a1a", color: "white", rotate: "12deg", zIndex: 10 }}
              className="absolute top-6 right-6 px-4 py-2 rounded-xl font-bold text-2xl"
            >
              HISS 🚫
            </motion.div>

            {/* Goose image — full card */}
            <div className="flex-1 relative flex items-center justify-center overflow-hidden" style={{ background: "#ccf5ff" }}>
              {current.goose_img ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={current.goose_img}
                  alt="Goose portrait"
                  className="w-full h-full object-cover"
                  draggable={false}
                />
              ) : (
                <GooseSVG size={160} />
              )}

              {/* Floating honk button */}
              {current.audio_url && (
                <button
                  onClick={(e) => { e.stopPropagation(); void toggleHonk(); }}
                  className="absolute bottom-4 right-4 w-14 h-14 rounded-full flex items-center justify-center text-2xl cursor-pointer"
                  style={{ background: playing ? "#ff1f7d" : "#ff6b00", border: "3px solid #1a1a1a", boxShadow: "3px 3px 0 #1a1a1a" }}
                >
                  {playing ? "⏹️" : "🔊"}
                </button>
              )}
            </div>
          </motion.div>
        </div>

        {/* Buttons */}
        <div className="flex gap-6 items-center">
          <motion.button
            whileTap={{ scale: 0.88 }}
            onClick={() => swipe("pass")}
            className="w-16 h-16 rounded-full flex items-center justify-center text-2xl font-bold cursor-pointer"
            style={{ background: "#ff1f7d", border: "3px solid #1a1a1a", boxShadow: "4px 4px 0 #1a1a1a", color: "white" }}
          >
            🚫
          </motion.button>

          <motion.button
            whileTap={{ scale: 0.88 }}
            onClick={() => swipe("like")}
            className="w-16 h-16 rounded-full flex items-center justify-center text-2xl font-bold cursor-pointer"
            style={{ background: "#8aff3c", border: "3px solid #1a1a1a", boxShadow: "4px 4px 0 #1a1a1a" }}
          >
            🪿
          </motion.button>
        </div>

        <p className="text-xs text-dark/40 font-semibold">← hiss · honk →</p>

        <GooseButton variant="secondary" size="sm" onClick={() => router.push("/profile")}>
          ← Back to Profile
        </GooseButton>
      </div>
    </main>
  );
}
