"use client";

import { useEffect, useLayoutEffect, useState, useRef, useCallback, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { motion, useMotionValue, useTransform, animate, AnimatePresence, useAnimation } from "framer-motion";
import GooseSVG from "@/components/GooseSVG";
import GooseButton from "@/components/GooseButton";
import { createClient } from "@/lib/supabase/client";
import { SOUNDS } from "@/lib/sounds";

interface GooseProfile {
  user_id: string;
  name: string | null;
  goose_img: string | null;
  audio_url: string | null;
  personality: { interests?: string[]; vibe?: string } | null;
}

interface MatchNotif {
  user_id: string;
  name: string | null;
  goose_img: string | null;
}

/** Shared portrait area for stack top + peek card. */
function MatchCardPortrait({
  profile,
  fetchPriority,
  alt = "",
  children,
}: {
  profile: GooseProfile;
  fetchPriority?: "high" | "low";
  alt?: string;
  children?: ReactNode;
}) {
  return (
    <div
      className="flex-1 relative flex min-h-0 items-center justify-center overflow-hidden"
      style={{ background: "#ccf5ff" }}
    >
      {profile.goose_img ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={profile.goose_img}
          alt={alt}
          className="absolute inset-0 h-full w-full object-cover"
          draggable={false}
          loading="eager"
          fetchPriority={fetchPriority}
        />
      ) : (
        <GooseSVG size={160} />
      )}
      {children}
    </div>
  );
}

/** Legacy: "1" meant user hid the clip (treated as off). */
const LEGACY_HIDE_SWIPE_LEFT_VIDEO_KEY = "goose_hide_swipe_left_video";
/** "1" = user wants pass clip allowed; "0" = sound-only pass. Absent = on unless legacy hide. */
const PASS_CLIP_ENABLED_KEY = "goose_pass_clip_enabled";
/** "1" after the pass video has been shown once — clip never auto-plays again (FAHHH only). */
const PASS_CLIP_ALREADY_SHOWN_KEY = "goose_pass_clip_already_shown";
const SWIPE_SOUND_VOLUME = 0.22;
/** Pass clip starts this far down (px), jumps once to `yMidVh`, holds until dismissed / ended, then returns here. */
const PASS_CLIP_Y_REST_PX = 108;
const PASS_CLIP_Y_MID_VH = 40;

function passClipHasBeenShown(): boolean {
  try {
    return localStorage.getItem(PASS_CLIP_ALREADY_SHOWN_KEY) === "1";
  } catch {
    return false;
  }
}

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
  const [matchNotif, setMatchNotif] = useState<MatchNotif | null>(null);
  // track which user IDs I've already liked so the realtime handler can check instantly
  const myLikesRef = useRef<Set<string>>(new Set());
  const swipeInFlightRef = useRef(false);
  const [playing, setPlaying] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const swipeLeftVideoRef = useRef<HTMLVideoElement | null>(null);
  const cancelLikeDelayRef = useRef<(() => void) | null>(null);
  const fahhhPassAudioRef = useRef<HTMLAudioElement | null>(null);
  const [showPassVideo, setShowPassVideo] = useState(false);
  /** Bumps so `<video key=…>` remounts each pass; reused element stayed ended/paused and never refired `loadeddata`. */
  const [passClipMountKey, setPassClipMountKey] = useState(0);
  /** Set when `<video>` fires `onError` (e.g. missing `public/sounds/swipe_left.mp4`). */
  const [passClipLoadFailed, setPassClipLoadFailed] = useState(false);
  /** Default on until mount reads localStorage (avoids first pass before effect with clip wrongly “off”). */
  const [passClipEnabled, setPassClipEnabled] = useState(true);

  const passClipJumpControls = useAnimation();
  const passClipDismissLock = useRef(false);
  /** Set when we open the pass overlay; only then may dismiss mark one-time clip as seen. */
  const passClipOpenedForSessionRef = useRef(false);

  const dismissPassClipWithFall = useCallback(async () => {
    if (passClipDismissLock.current) return;
    passClipDismissLock.current = true;
    try {
      await passClipJumpControls.start({
        y: PASS_CLIP_Y_REST_PX,
        transition: { duration: 0.38, ease: [0.52, 0, 0.74, 0.98] },
      });
    } finally {
      if (passClipOpenedForSessionRef.current) {
        try {
          localStorage.setItem(PASS_CLIP_ALREADY_SHOWN_KEY, "1");
        } catch {
          /* private mode */
        }
        passClipOpenedForSessionRef.current = false;
      }
      swipeLeftVideoRef.current?.pause();
      setShowPassVideo(false);
      passClipDismissLock.current = false;
    }
  }, [passClipJumpControls]);

  /** One jump from rest (below) to mid-viewport; stays there until dismiss / ended / error timeout. */
  useLayoutEffect(() => {
    if (!showPassVideo) return;
    void passClipJumpControls.set({ y: PASS_CLIP_Y_REST_PX });
    void passClipJumpControls.start({
      y: `-${PASS_CLIP_Y_MID_VH}vh`,
      transition: { duration: 0.52, ease: [0.25, 1, 0.4, 1] },
    });
  }, [showPassVideo, passClipMountKey, passClipJumpControls]);

  const x = useMotionValue(0);
  const rotate = useTransform(x, [-200, 200], [-18, 18]);
  const likeOpacity = useTransform(x, [20, 100], [0, 1]);
  const passOpacity = useTransform(x, [-100, -20], [1, 0]);

  useEffect(() => {
    try {
      const legacyHidden =
        localStorage.getItem(LEGACY_HIDE_SWIPE_LEFT_VIDEO_KEY) === "1";
      const flag = localStorage.getItem(PASS_CLIP_ENABLED_KEY);
      if (legacyHidden || flag === "0") setPassClipEnabled(false);
      else setPassClipEnabled(true);
    } catch {
      setPassClipEnabled(true);
    }
  }, []);

  useEffect(() => {
    const supabase = createClient();
    let channel: ReturnType<typeof supabase.channel> | null = null;
    let cleanedUp = false;

    async function load() {
      const { data: { user } } = await supabase.auth.getUser();
      if (cleanedUp) return;
      if (!user) { router.push("/login"); return; }
      setMyUserId(user.id);

      const [{ data: profileData }, { data: mySwipes }] = await Promise.all([
        supabase
          .from("profiles")
          .select("user_id, name, goose_img, audio_url, personality")
          .neq("user_id", user.id)
          .not("goose_img", "is", null),
        supabase
          .from("swipes")
          .select("swiped_id, direction")
          .eq("swiper_id", user.id),
      ]);

      if (cleanedUp) return;
      const rows = mySwipes ?? [];
      const swipedIds = new Set(rows.map((r) => r.swiped_id as string));
      myLikesRef.current = new Set(
        rows.filter((r) => r.direction === "like").map((r) => r.swiped_id as string)
      );
      const filtered = (profileData ?? []).filter((p) => !swipedIds.has(p.user_id));
      setProfiles(filtered);
      setLoading(false);

      // Realtime: someone liked me → check if it's mutual → notify
      channel = supabase.channel(`incoming-likes-${user.id}-${Date.now()}`);
      channel
        .on(
          "postgres_changes",
          {
            event: "INSERT",
            schema: "public",
            table: "swipes",
            filter: `swiped_id=eq.${user.id}`,
          },
          async (payload) => {
            const { swiper_id, direction } = payload.new as { swiper_id: string; direction: string };
            if (direction !== "like") return;
            if (!myLikesRef.current.has(swiper_id)) return;

            const { data } = await supabase
              .from("profiles")
              .select("user_id, name, goose_img")
              .eq("user_id", swiper_id)
              .single();

            if (data) setMatchNotif(data as MatchNotif);
          }
        )
        .subscribe();
    }

    load();

    return () => {
      cleanedUp = true;
      if (channel) supabase.removeChannel(channel);
    };
  }, [router]);

  const current = profiles[index] ?? null;
  const nextProfile = profiles[index + 1] ?? null;

  useEffect(() => {
    const prefetch = (url: string | null | undefined) => {
      if (!url) return;
      const img = new Image();
      img.src = url;
    };
    prefetch(profiles[index + 1]?.goose_img);
    prefetch(profiles[index + 2]?.goose_img);
  }, [index, profiles]);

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
      v.volume = 0.35;
      void v.play().catch(() => {
        v.muted = true;
        void v.play().catch((err) => console.warn("swipe_left fallback play:", err));
      });
    }, 150);
    return () => clearTimeout(t);
  }, [showPassVideo, passClipMountKey, passClipLoadFailed]);

  /** Error state — hold at mid, then fall away. */
  useEffect(() => {
    if (!showPassVideo || !passClipLoadFailed) return;
    const t = window.setTimeout(() => void dismissPassClipWithFall(), 5000);
    return () => clearTimeout(t);
  }, [showPassVideo, passClipMountKey, passClipLoadFailed, dismissPassClipWithFall]);

  function skipPassVideoThisTime() {
    void dismissPassClipWithFall();
  }

  async function neverShowPassVideoAgain() {
    try {
      localStorage.setItem(PASS_CLIP_ENABLED_KEY, "0");
      localStorage.setItem(LEGACY_HIDE_SWIPE_LEFT_VIDEO_KEY, "1");
    } catch {
      /* ignore */
    }
    setPassClipEnabled(false);
    await dismissPassClipWithFall();
  }

  const reenablePassVideoClip = useCallback(() => {
    try {
      localStorage.setItem(PASS_CLIP_ENABLED_KEY, "1");
      localStorage.removeItem(LEGACY_HIDE_SWIPE_LEFT_VIDEO_KEY);
    } catch {
      /* ignore */
    }
    setPassClipEnabled(true);
  }, []);

  const showPassVideoRef = useRef(false);
  useEffect(() => {
    showPassVideoRef.current = showPassVideo;
  }, [showPassVideo]);

  const setPassClipSoundOnly = useCallback(() => {
    try {
      localStorage.setItem(PASS_CLIP_ENABLED_KEY, "0");
    } catch {
      /* ignore */
    }
    setPassClipEnabled(false);
    if (showPassVideoRef.current) void dismissPassClipWithFall();
    else {
      swipeLeftVideoRef.current?.pause();
      setShowPassVideo(false);
    }
  }, [dismissPassClipWithFall]);

  function playFahhhPassSound() {
    try {
      if (!fahhhPassAudioRef.current) {
        fahhhPassAudioRef.current = new Audio();
      }
      const a = fahhhPassAudioRef.current;
      a.src = SOUNDS.fahhhSkip;
      a.volume = SWIPE_SOUND_VOLUME;
      a.currentTime = 0;
      void a.play().catch((err) => console.warn("FAHHH skip sound:", err));
    } catch (err) {
      console.warn("FAHHH skip sound:", err);
    }
  }

  function playSwipeSound(direction: "like" | "pass") {
    const audio = new Audio(direction === "like" ? "/sounds/YAA.mp3" : "/sounds/FAHHH.mp3");
    audio.volume = SWIPE_SOUND_VOLUME;
    audio.play().catch(() => {});
  }

  async function swipe(direction: "like" | "pass") {
    if (!current || !myUserId || swipeInFlightRef.current) return;
    swipeInFlightRef.current = true;

    const likedProfile = current;
    const swiperId = myUserId;

    stopHonk();
    if (direction === "like") {
      playSwipeSound("like");
    } else {
      // Pass: one-time video, independent of further swipes (don’t remount while it’s already open).
      const openPassClip =
        passClipEnabled && !passClipHasBeenShown() && !showPassVideo;
      if (!openPassClip) {
        const passVideoPlaying =
          showPassVideo && passClipEnabled && !passClipHasBeenShown();
        if (!passVideoPlaying) playSwipeSound("pass");
      } else {
        setPassClipLoadFailed(false);
        setPassClipMountKey((k) => k + 1);
        passClipOpenedForSessionRef.current = true;
        setShowPassVideo(true);
      }
    }
    setResult(direction);

    if (direction === "like") {
      // Persist after the card flies off — don’t block the animation on network.
      void (async () => {
        const supabase = createClient();
        try {
          const { error: likeErr } = await supabase.from("swipes").upsert(
            {
              swiper_id: swiperId,
              swiped_id: likedProfile.user_id,
              direction: "like"
            },
            { onConflict: "swiper_id,swiped_id" }
          );
          if (likeErr) console.error("likes upsert:", likeErr);

          const { error: matchErr } = await supabase.rpc("append_match", {
            p_user_id: swiperId,
            p_match_id: likedProfile.user_id,
          });
          if (matchErr) console.error("append_match:", matchErr);

          myLikesRef.current.add(likedProfile.user_id);

          const { data } = await supabase
            .from("swipes")
            .select("swiper_id")
            .eq("swiper_id", likedProfile.user_id)
            .eq("swiped_id", swiperId)
            .eq("direction", "like")
            .maybeSingle();

          if (data) {
            setMatchNotif({
              user_id: likedProfile.user_id,
              name: likedProfile.name,
              goose_img: likedProfile.goose_img,
            });
          }
        } catch (err) {
          console.error("persist like:", err);
        }
      })();
    } else {
      void (async () => {
        const supabase = createClient();
        try {
          const { error: passErr } = await supabase.from("swipes").upsert(
            {
              swiper_id: swiperId,
              swiped_id: likedProfile.user_id,
              direction: "pass",
            },
            { onConflict: "swiper_id,swiped_id" }
          );
          if (passErr) console.error("swipes pass upsert:", passErr);
        } catch (err) {
          console.error("persist pass:", err);
        }
      })();
    }

    try {
      if (direction === "like") {
        // Snap to "interests visible" position if not already past it, then hold
        if (x.get() < 90) {
          await animate(x, 90, { type: "spring", stiffness: 500, damping: 32 });
        }
        await new Promise<void>((r) => {
          const t = setTimeout(r, 1000);
          cancelLikeDelayRef.current = () => { clearTimeout(t); r(); };
        });
        cancelLikeDelayRef.current = null;
        await animate(x, 500, { type: "spring", stiffness: 520, damping: 38, mass: 0.55 });
      } else {
        await animate(x, -500, { type: "spring", stiffness: 520, damping: 38, mass: 0.55 });
      }
      x.set(0);
      setResult(null);
      setIndex((i) => i + 1);
    } finally {
      swipeInFlightRef.current = false;
    }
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
            aria-modal="false"
            aria-label="Pass reaction clip"
            className="fixed bottom-0 left-0 z-[100] flex flex-col items-start pointer-events-none pl-2 sm:pl-3"
            style={{
              paddingLeft: "max(0.5rem, env(safe-area-inset-left))",
              paddingBottom: "max(0.5rem, env(safe-area-inset-bottom))",
            }}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
          >
            <div className="pointer-events-auto flex max-w-[min(88vw,280px)] flex-col items-start gap-2">
              <div className="relative flex items-end">
                <button
                  type="button"
                  aria-label="Dismiss clip"
                  onClick={skipPassVideoThisTime}
                  className="absolute -top-1 left-full z-10 ml-1 min-h-[44px] min-w-[44px] text-2xl font-black leading-none text-dark/80 hover:text-dark"
                >
                  ×
                </button>
                <motion.div
                  initial={false}
                  animate={passClipJumpControls}
                  style={{ transformOrigin: "50% 100%" }}
                  className="max-w-[min(88vw,280px)] overflow-hidden rounded-2xl border-[3px] border-[#1a1a1a] shadow-[6px_6px_0_#1a1a1a] will-change-transform"
                >
                  {passClipLoadFailed ? (
                    <div className="bg-[#fff8b0] px-3 py-3" role="alert">
                      <p className="text-xs font-bold leading-snug text-dark/90">
                        <span aria-hidden>🎬 </span>
                        Clip missing — add <code className="text-[11px]">public/sounds/swipe_left.mp4</code>. Pass uses{" "}
                        <code className="text-[11px]">FAHHH.mp3</code> when off.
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
                      className="block max-h-[min(36vh,280px)] w-auto max-w-[min(88vw,280px)] bg-black object-contain"
                      onLoadedData={(e) => {
                        const v = e.currentTarget;
                        v.muted = false;
                        v.volume = 0.35;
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
                      onEnded={() => void dismissPassClipWithFall()}
                    />
                  )}
                </motion.div>
              </div>
              <div className="flex flex-wrap gap-x-3 gap-y-1 text-[11px] font-bold">
                <button type="button" onClick={skipPassVideoThisTime} className="underline text-dark/75 hover:text-dark">
                  Skip
                </button>
                <button type="button" onClick={neverShowPassVideoAgain} className="underline text-dark/75 hover:text-dark">
                  Don&apos;t show again
                </button>
              </div>
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>

      {/* Mutual match overlay */}
      <AnimatePresence>
        {matchNotif && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-6"
            style={{ background: "rgba(0,0,0,0.7)" }}
          >
            <motion.div
              initial={{ scale: 0.7, y: 40 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.7, y: 40 }}
              transition={{ type: "spring", stiffness: 300, damping: 22 }}
              className="w-full max-w-sm rounded-3xl p-8 flex flex-col items-center gap-5 text-center"
              style={{ background: "#fffbee", border: "4px solid #1a1a1a", boxShadow: "8px 8px 0 #1a1a1a" }}
            >
              <motion.p
                animate={{ scale: [1, 1.08, 1] }}
                transition={{ duration: 0.8, repeat: Infinity }}
                className="text-4xl font-black"
                style={{ fontFamily: "var(--font-lilita), Impact, sans-serif", color: "#ff1f7d", WebkitTextStroke: "1.5px #1a1a1a" }}
              >
                IT&apos;S A MATCH! 🪿🪿
              </motion.p>

              <div
                className="w-28 h-28 rounded-2xl overflow-hidden flex items-center justify-center"
                style={{ border: "3px solid #1a1a1a", background: "#ccf5ff" }}
              >
                {matchNotif.goose_img
                  // eslint-disable-next-line @next/next/no-img-element
                  ? <img src={matchNotif.goose_img} alt="match" className="w-full h-full object-cover" />
                  : <GooseSVG size={64} />
                }
              </div>

              <p className="font-bold text-xl" style={{ color: "#1a1a1a" }}>
                {matchNotif.name ?? "Unnamed Goose"} honked back! 🎉
              </p>

              <div className="flex flex-col gap-3 w-full">
                <GooseButton onClick={() => { setMatchNotif(null); router.push(`/messages/${matchNotif.user_id}`); }}>
                  Start Honking 🔊
                </GooseButton>
                <GooseButton variant="secondary" onClick={() => { setMatchNotif(null); cancelLikeDelayRef.current?.(); }}>
                  Keep Swiping
                </GooseButton>
              </div>
            </motion.div>
          </motion.div>
        )}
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
          {profiles.length - index}{" "}
          {profiles.length - index === 1 ? "goose" : "geese"} left in the pond
        </p>
        {!passClipEnabled ? (
          <button
            type="button"
            onClick={reenablePassVideoClip}
            className="mt-2 text-xs font-bold underline text-white/95 hover:text-white"
          >
            Turn on pass clip (bottom jump)
          </button>
        ) : (
          <button
            type="button"
            onClick={setPassClipSoundOnly}
            className="mt-2 text-xs font-bold underline text-white/95 hover:text-white"
          >
            Pass: sound only (no clip)
          </button>
        )}
      </div>

      <div className="flex-1 flex flex-col items-center justify-center px-4 gap-6">

        {/* Swipe card */}
        <div className="relative w-full max-w-sm h-[480px] flex items-center justify-center">

          {/* Next profile under the current card (preloaded + eager img) */}
          {nextProfile ? (
            <div
              className="absolute inset-0 rounded-3xl flex flex-col overflow-hidden pointer-events-none select-none"
              style={{
                background: "white",
                border: "3px solid #1a1a1a",
                boxShadow: "5px 5px 0 #1a1a1a",
                transform: "scale(0.92) translateY(14px)",
                zIndex: 0,
              }}
              aria-hidden
            >
              <MatchCardPortrait profile={nextProfile} fetchPriority="high" />
            </div>
          ) : null}

          {/* Current card */}
          <motion.div
            style={{ x, rotate, background: "white", border: "3px solid #1a1a1a", boxShadow: "6px 6px 0 #1a1a1a", zIndex: 1 }}
            drag="x"
            dragConstraints={{ left: 0, right: 0 }}
            dragElastic={0.08}
            dragMomentum={false}
            onDragEnd={(_, info) => {
              const ox = info.offset.x;
              const vx = info.velocity.x;
              const commitLike = ox > 72 || (vx > 380 && ox > 28);
              const commitPass = ox < -72 || (vx < -380 && ox < -28);
              if (commitLike) void swipe("like");
              else if (commitPass) void swipe("pass");
              else void animate(x, 0, { type: "spring", stiffness: 520, damping: 34, mass: 0.5 });
            }}
            className="absolute inset-0 rounded-3xl flex flex-col overflow-hidden cursor-grab active:cursor-grabbing touch-pan-y"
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

            {/* Interests panel — slides up from bottom as user swipes right */}
            {current.personality?.interests?.length ? (
              <motion.div
                style={{ opacity: likeOpacity, zIndex: 9 }}
                className="absolute bottom-0 left-0 right-0 px-4 py-4 flex flex-col gap-2 pointer-events-none"
                aria-hidden
              >
                <div
                  className="rounded-2xl px-4 py-3 flex flex-col gap-2"
                  style={{ background: "rgba(255,251,238,0.92)", border: "2.5px solid #1a1a1a", backdropFilter: "blur(6px)" }}
                >
                  <p className="text-xs font-bold uppercase tracking-wide text-dark/60">🎯 Interests</p>
                  <div className="flex flex-wrap gap-1.5">
                    {current.personality.interests.map((interest, i) => {
                      const colors = ["#ff1f7d", "#ff6b00", "#ffe600", "#8aff3c", "#00c8ff", "#c04bff"];
                      return (
                        <span
                          key={interest}
                          className="px-2.5 py-1 text-xs font-bold text-dark rounded-full"
                          style={{ background: colors[i % colors.length], border: "2px solid #1a1a1a" }}
                        >
                          {interest}
                        </span>
                      );
                    })}
                  </div>
                </div>
              </motion.div>
            ) : null}

            <MatchCardPortrait profile={current} fetchPriority="high" alt="Goose portrait">
              {current.audio_url ? (
                <button
                  type="button"
                  onClick={(e) => { e.stopPropagation(); void toggleHonk(); }}
                  className="absolute bottom-4 right-4 z-20 w-14 h-14 rounded-full flex items-center justify-center text-2xl cursor-pointer"
                  style={{ background: playing ? "#ff1f7d" : "#ff6b00", border: "3px solid #1a1a1a", boxShadow: "3px 3px 0 #1a1a1a" }}
                >
                  {playing ? "⏹️" : "🔊"}
                </button>
              ) : null}
            </MatchCardPortrait>
          </motion.div>
        </div>

        {/* Buttons */}
        <div className="flex gap-10 items-center justify-center px-2">
          <motion.button
            type="button"
            aria-label="Pass"
            whileTap={{ scale: 0.92 }}
            onClick={() => void swipe("pass")}
            className="min-w-[5.5rem] min-h-[5.5rem] w-[5.5rem] h-[5.5rem] rounded-full flex items-center justify-center text-4xl font-bold cursor-pointer select-none"
            style={{ background: "#ff1f7d", border: "3px solid #1a1a1a", boxShadow: "5px 5px 0 #1a1a1a", color: "white" }}
          >
            🚫
          </motion.button>

          <motion.button
            type="button"
            aria-label="Like"
            whileTap={{ scale: 0.92 }}
            onClick={() => void swipe("like")}
            className="min-w-[5.5rem] min-h-[5.5rem] w-[5.5rem] h-[5.5rem] rounded-full flex items-center justify-center text-4xl font-bold cursor-pointer select-none"
            style={{ background: "#8aff3c", border: "3px solid #1a1a1a", boxShadow: "5px 5px 0 #1a1a1a" }}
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
