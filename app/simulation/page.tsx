"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { createClient } from "@/lib/supabase/client";
import GooseSVG from "@/components/GooseSVG";
import GooseButton from "@/components/GooseButton";
import type { GoosePersonality } from "@/app/api/analyze-audio/route";

// ── Constants ──────────────────────────────────────────────────────────────────
const ROOM_W = 640;
const ROOM_H = 400;
const AVATAR_R = 26;
const COLLISION_DIST = AVATAR_R * 2 + 6;
const DEFAULT_SPEED = 1.3;
const TICK_MS = 50;
const BASE_DT = 0.05; // sim-seconds per physics step
const SIM_DURATION = 90; // total sim-seconds
const SIM_STEPS = Math.round(SIM_DURATION / BASE_DT); // 1800
const COOLDOWN_STEPS = 300; // 15 sim-seconds between same pair
const MAX_CONCURRENT = 3;

// ── Types ──────────────────────────────────────────────────────────────────────
interface InternalGoose {
  user_id: string;
  name: string;
  goose_img: string | null;
  personality: GoosePersonality | null;
  pos: { x: number; y: number };
  vel: { vx: number; vy: number };
  inConversation: boolean;
}

interface LogEntry {
  id: string;
  nameA: string;
  nameB: string;
  imgA: string | null;
  imgB: string | null;
  userIdA: string;
  userIdB: string;
  status: "pending" | "streaming" | "done";
  outcome?: "positive" | "negative" | "neutral";
  summary?: string;
  dialogue?: { speaker: string; text: string }[];
  /** partial line currently being typed */
  streamingLine?: string;
}

interface DisplaySnap {
  x: number;
  y: number;
  inConversation: boolean;
}

interface EmojiBurst {
  id: string;
  x: number;
  y: number;
  emoji: string;
}

// ── Helpers ────────────────────────────────────────────────────────────────────
function pairKey(a: string, b: string) {
  return a < b ? `${a}__${b}` : `${b}__${a}`;
}

const OUTCOME_EMOJI = { positive: "💚", negative: "💔", neutral: "😐" } as const;
const OUTCOME_COLOR = { positive: "#8aff3c", negative: "#ff1f7d", neutral: "#bbb" } as const;

/** Suggest a wander speed inversely scaled to participant density. */
function autoSpeed(n: number) {
  return parseFloat((DEFAULT_SPEED * Math.sqrt(10 / Math.max(n, 1))).toFixed(2));
}

// ── Main Component ─────────────────────────────────────────────────────────────
export default function SimulationPage() {
  const router = useRouter();
  const [phase, setPhase] = useState<"loading" | "config" | "running" | "ended">("loading");
  const [profiles, setProfiles] = useState<InternalGoose[]>([]);
  const allProfilesRef = useRef<InternalGoose[]>([]);
  const [configCount, setConfigCount] = useState(10);
  const [configSpeed, setConfigSpeed] = useState(DEFAULT_SPEED);
  const wanderSpeedRef = useRef(DEFAULT_SPEED);
  const [snap, setSnap] = useState<DisplaySnap[]>([]);
  const [log, setLog] = useState<LogEntry[]>([]);
  const [timeLeft, setTimeLeft] = useState(SIM_DURATION);
  const [speed, setSpeed] = useState(1);
  const [finalScores, setFinalScores] = useState<Map<string, number>>(new Map());
  const [finalCounts, setFinalCounts] = useState<Map<string, number>>(new Map());
  const [emojiBursts, setEmojiBursts] = useState<EmojiBurst[]>([]);

  // Mutable physics refs — never trigger re-renders
  const myUserIdRef = useRef<string | null>(null);
  const goosesRef = useRef<InternalGoose[]>([]);
  const stepRef = useRef(0);
  const speedRef = useRef(1);
  const activeCRef = useRef(0);
  const cooldownsRef = useRef<Map<string, number>>(new Map());
  const scoresRef = useRef<Map<string, number>>(new Map());
  const countsRef = useRef<Map<string, number>>(new Map());
  const logRef = useRef<LogEntry[]>([]);

  // ── Load profiles ────────────────────────────────────────────────────────────
  useEffect(() => {
    async function load() {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) {
        router.push("/login");
        return;
      }
      myUserIdRef.current = user.id;

      const [{ data: others }, { data: me }] = await Promise.all([
        supabase
          .from("profiles")
          .select("user_id, goose_img, name, personality")
          .neq("user_id", user.id)
          .not("goose_img", "is", null)
          .limit(9),
        supabase
          .from("profiles")
          .select("user_id, goose_img, name, personality")
          .eq("user_id", user.id)
          .single(),
      ]);

      type RawProfile = {
        user_id: string;
        goose_img: string | null;
        name: string | null;
        personality: unknown;
      };

      const raw: RawProfile[] = [
        ...(me ? [me as RawProfile] : []),
        ...((others ?? []) as RawProfile[]),
      ];

      const geese: InternalGoose[] = raw.map((p, i) => ({
        user_id: p.user_id,
        name: p.name ?? `Goose ${i + 1}`,
        goose_img: p.goose_img,
        personality: (p.personality as GoosePersonality) ?? null,
        pos: { x: 0, y: 0 },
        vel: { vx: 0, vy: 0 },
        inConversation: false,
      }));

      allProfilesRef.current = geese;
      const defaultCount = Math.min(geese.length, 10);
      setConfigCount(defaultCount);
      setConfigSpeed(parseFloat(autoSpeed(defaultCount).toFixed(2)));
      setPhase("config");
    }
    load();
  }, [router]);

  // ── Async streaming conversation ────────────────────────────────────────────
  const triggerConversation = useCallback(async (idxA: number, idxB: number) => {
    const a = goosesRef.current[idxA];
    const b = goosesRef.current[idxB];
    if (!a || !b) return;

    const id = crypto.randomUUID();
    const entry: LogEntry = {
      id,
      nameA: a.name,
      nameB: b.name,
      imgA: a.goose_img,
      imgB: b.goose_img,
      userIdA: a.user_id,
      userIdB: b.user_id,
      status: "pending",
      dialogue: [],
    };

    logRef.current = [entry, ...logRef.current];
    setLog([...logRef.current]);

    const update = (patch: Partial<LogEntry>) => {
      logRef.current = logRef.current.map((e) =>
        e.id === id ? { ...e, ...patch } : e
      );
      setLog([...logRef.current]);
    };

    try {
      const res = await fetch("/api/goose-conversation", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          gooseA: { name: a.name, personality: a.personality },
          gooseB: { name: b.name, personality: b.personality },
        }),
      });

      if (!res.ok || !res.body) throw new Error(`HTTP ${res.status}`);

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buf = "";
      const dialogue: { speaker: string; text: string }[] = [];
      let outcome: "positive" | "negative" | "neutral" = "neutral";
      let summary = "";

      update({ status: "streaming" });

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buf += decoder.decode(value, { stream: true });

        // Split on newlines, keep trailing partial line in buf
        const lines = buf.split("\n");
        buf = lines.pop() ?? "";

        for (const line of lines) {
          const trimmed = line.trim();
          if (!trimmed) continue;

          if (trimmed.startsWith("OUTCOME:")) {
            const val = trimmed.slice(8).trim().toLowerCase();
            if (val === "positive" || val === "negative" || val === "neutral") {
              outcome = val;
            }
          } else if (trimmed.startsWith("SUMMARY:")) {
            summary = trimmed.slice(8).trim();
          } else {
            const colon = trimmed.indexOf(": ");
            if (colon > 0) {
              const speaker = trimmed.slice(0, colon).trim();
              const text = trimmed.slice(colon + 2).trim();
              if (speaker && text) {
                dialogue.push({ speaker, text });
                update({ dialogue: [...dialogue], streamingLine: undefined });
              }
            }
          }
        }

        // Show partial (currently-typing) line — but only if it looks like dialogue, not metadata
        const bufTrimmed = buf.trim();
        if (bufTrimmed && !bufTrimmed.startsWith("OUTCOME:") && !bufTrimmed.startsWith("SUMMARY:")) {
          update({ streamingLine: bufTrimmed });
        }
      }

      // Process any remaining buffer content (stream ended without trailing newline)
      if (buf.trim()) {
        const trimmed = buf.trim();
        if (trimmed.startsWith("OUTCOME:")) {
          const val = trimmed.slice(8).trim().toLowerCase();
          if (val === "positive" || val === "negative" || val === "neutral") outcome = val;
        } else if (trimmed.startsWith("SUMMARY:")) {
          summary = trimmed.slice(8).trim();
        } else {
          const colon = trimmed.indexOf(": ");
          if (colon > 0) {
            dialogue.push({ speaker: trimmed.slice(0, colon).trim(), text: trimmed.slice(colon + 2).trim() });
          }
        }
      }

      update({ status: "done", dialogue, outcome, summary, streamingLine: undefined });

      // Spawn emoji burst between the two geese
      const posA = goosesRef.current[idxA]?.pos;
      const posB = goosesRef.current[idxB]?.pos;
      if (posA && posB) {
        const burstEmoji = outcome === "positive" ? "💚" : outcome === "negative" ? "💔" : "😐";
        const burst: EmojiBurst = {
          id: crypto.randomUUID(),
          x: (posA.x + posB.x) / 2,
          y: (posA.y + posB.y) / 2,
          emoji: burstEmoji,
        };
        setEmojiBursts((prev) => [...prev, burst]);
        setTimeout(() => {
          setEmojiBursts((prev) => prev.filter((b) => b.id !== burst.id));
        }, 1200);
      }

      const key = pairKey(a.user_id, b.user_id);
      scoresRef.current.set(
        key,
        (scoresRef.current.get(key) ?? 0) +
          (outcome === "positive" ? 1 : outcome === "negative" ? -1 : 0)
      );
      countsRef.current.set(key, (countsRef.current.get(key) ?? 0) + 1);
    } catch (err) {
      console.error("Conversation failed:", err);
      update({
        status: "done",
        outcome: "neutral",
        summary: "They passed each other in silence.",
        dialogue: [],
        streamingLine: undefined,
      });
    } finally {
      if (goosesRef.current[idxA]) goosesRef.current[idxA].inConversation = false;
      if (goosesRef.current[idxB]) goosesRef.current[idxB].inConversation = false;
      activeCRef.current = Math.max(0, activeCRef.current - 1);
    }
  }, []);

  // ── Physics step ─────────────────────────────────────────────────────────────
  const stepPhysics = useCallback(() => {
    const geese = goosesRef.current;
    const N = geese.length;

    // Move all geese
    for (let i = 0; i < N; i++) {
      const g = geese[i];
      if (g.inConversation) continue;
      g.pos.x += g.vel.vx;
      g.pos.y += g.vel.vy;
      // Wall bounce with slight nudge to avoid sticking
      if (g.pos.x - AVATAR_R < 0) {
        g.pos.x = AVATAR_R;
        g.vel.vx = Math.abs(g.vel.vx);
      }
      if (g.pos.x + AVATAR_R > ROOM_W) {
        g.pos.x = ROOM_W - AVATAR_R;
        g.vel.vx = -Math.abs(g.vel.vx);
      }
      if (g.pos.y - AVATAR_R < 0) {
        g.pos.y = AVATAR_R;
        g.vel.vy = Math.abs(g.vel.vy);
      }
      if (g.pos.y + AVATAR_R > ROOM_H) {
        g.pos.y = ROOM_H - AVATAR_R;
        g.vel.vy = -Math.abs(g.vel.vy);
      }
      // Clamp speed
      const spd = Math.sqrt(g.vel.vx * g.vel.vx + g.vel.vy * g.vel.vy);
      if (spd > 0 && (spd > wanderSpeedRef.current * 1.5 || spd < wanderSpeedRef.current * 0.6)) {
        g.vel.vx = (g.vel.vx / spd) * wanderSpeedRef.current;
        g.vel.vy = (g.vel.vy / spd) * wanderSpeedRef.current;
      }
    }

    // Collision detection
    for (let i = 0; i < N; i++) {
      for (let j = i + 1; j < N; j++) {
        const a = geese[i];
        const b = geese[j];
        if (a.inConversation || b.inConversation) continue;
        if (activeCRef.current >= MAX_CONCURRENT) continue;

        const dx = b.pos.x - a.pos.x;
        const dy = b.pos.y - a.pos.y;
        const dist = Math.sqrt(dx * dx + dy * dy);
        if (dist >= COLLISION_DIST) continue;

        const key = pairKey(a.user_id, b.user_id);
        if ((cooldownsRef.current.get(key) ?? 0) > stepRef.current) continue;

        // Trigger conversation
        a.inConversation = true;
        b.inConversation = true;
        activeCRef.current++;
        cooldownsRef.current.set(key, stepRef.current + COOLDOWN_STEPS);

        // Push apart
        const len = dist || 1;
        const nx = dx / len;
        const ny = dy / len;
        a.vel.vx = -nx * wanderSpeedRef.current;
        a.vel.vy = -ny * wanderSpeedRef.current;
        b.vel.vx = nx * wanderSpeedRef.current;
        b.vel.vy = ny * wanderSpeedRef.current;

        void triggerConversation(i, j);
      }
    }
  }, [triggerConversation]);

  // ── Physics loop ─────────────────────────────────────────────────────────────
  useEffect(() => {
    if (phase !== "running") return;

    const interval = setInterval(() => {
      const steps = speedRef.current;
      for (let s = 0; s < steps; s++) {
        stepRef.current++;
        stepPhysics();
        if (stepRef.current >= SIM_STEPS) break;
      }

      setSnap(
        goosesRef.current.map((g) => ({
          x: g.pos.x,
          y: g.pos.y,
          inConversation: g.inConversation,
        }))
      );
      setTimeLeft(Math.max(0, (SIM_STEPS - stepRef.current) * BASE_DT));

      if (stepRef.current >= SIM_STEPS) {
        setFinalScores(new Map(scoresRef.current));
        setFinalCounts(new Map(countsRef.current));
        setPhase("ended");
      }
    }, TICK_MS);

    return () => clearInterval(interval);
  }, [phase, stepPhysics]);

  // ── Start simulation from config ─────────────────────────────────────────────
  function startSimulation() {
    wanderSpeedRef.current = configSpeed;
    const selected = allProfilesRef.current.slice(0, configCount).map((p, i) => {
      const angle = Math.random() * 2 * Math.PI;
      const margin = AVATAR_R + 20;
      return {
        ...p,
        pos: {
          x: margin + Math.random() * (ROOM_W - margin * 2),
          y: margin + Math.random() * (ROOM_H - margin * 2),
        },
        vel: { vx: Math.cos(angle) * configSpeed, vy: Math.sin(angle) * configSpeed },
        inConversation: false,
        name: p.name ?? `Goose ${i + 1}`,
      };
    });
    goosesRef.current = selected;
    setProfiles(selected);
    setSnap(selected.map((g) => ({ x: g.pos.x, y: g.pos.y, inConversation: false })));
    stepRef.current = 0;
    speedRef.current = 1;
    setSpeed(1);
    setLog([]);
    logRef.current = [];
    scoresRef.current = new Map();
    countsRef.current = new Map();
    cooldownsRef.current = new Map();
    activeCRef.current = 0;
    setPhase("running");
  }

  // ── Controls ─────────────────────────────────────────────────────────────────
  function handleSpeedToggle() {
    const s = speed === 1 ? 4 : 1;
    setSpeed(s);
    speedRef.current = s;
  }

  function handleEndEarly() {
    setFinalScores(new Map(scoresRef.current));
    setFinalCounts(new Map(countsRef.current));
    setPhase("ended");
  }

  const formatTime = (s: number) =>
    `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

  // ── Results data ─────────────────────────────────────────────────────────────
  const topPairs = [...finalScores.entries()]
    .sort(([, a], [, b]) => b - a)
    .slice(0, 5)
    .map(([key, score]) => {
      const [idA, idB] = key.split("__");
      return {
        gooseA: profiles.find((p) => p.user_id === idA),
        gooseB: profiles.find((p) => p.user_id === idB),
        score,
        count: finalCounts.get(key) ?? 0,
      };
    })
    .filter((p) => p.gooseA && p.gooseB);

  const myId = myUserIdRef.current;
  const myPairs = myId
    ? [...finalScores.entries()]
        .filter(([key]) => key.includes(myId))
        .sort(([, a], [, b]) => b - a)
        .map(([key, score]) => {
          const [idA, idB] = key.split("__");
          const other = profiles.find((p) => p.user_id === (idA === myId ? idB : idA));
          return { other, score, count: finalCounts.get(key) ?? 0 };
        })
        .filter((p) => p.other)
    : [];

  const graphNodes = profiles.map((g, i) => {
    const angle = (i / Math.max(profiles.length, 1)) * 2 * Math.PI - Math.PI / 2;
    return { goose: g, cx: 220 + 170 * Math.cos(angle), cy: 220 + 170 * Math.sin(angle) };
  });

  // ── Render ────────────────────────────────────────────────────────────────────
  return (
    <main className="h-screen flex flex-col" style={{ background: "#fffbee" }}>
      {/* Header */}
      <div
        className="px-6 py-4 text-center shrink-0"
        style={{ background: "#c04bff", borderBottom: "4px solid #1a1a1a" }}
      >
        <h1
          className="text-3xl md:text-4xl text-white"
          style={{
            fontFamily: "var(--font-lilita), Impact, sans-serif",
            WebkitTextStroke: "1px #1a1a1a",
          }}
        >
          🪿 The Goose Social Simulation
        </h1>
        {phase === "running" && (
          <div className="flex items-center justify-center gap-3 mt-2 flex-wrap">
            <span
              className="text-white font-bold text-xl tabular-nums"
              style={{ fontFamily: "var(--font-lilita)" }}
            >
              {formatTime(timeLeft)}
            </span>
            <button
              onClick={handleSpeedToggle}
              className="px-4 py-1.5 rounded-xl font-bold text-sm cursor-pointer transition-all"
              style={{
                background: speed === 4 ? "#ffe600" : "rgba(255,255,255,0.15)",
                border: "2px solid white",
                color: speed === 4 ? "#1a1a1a" : "white",
              }}
            >
              {speed}x Speed
            </button>
            <button
              onClick={handleEndEarly}
              className="px-4 py-1.5 rounded-xl font-bold text-sm cursor-pointer"
              style={{
                background: "rgba(255,31,125,0.3)",
                border: "2px solid white",
                color: "white",
              }}
            >
              End Early
            </button>
          </div>
        )}
      </div>

      {/* ── Loading ── */}
      {phase === "loading" && (
        <div className="flex-1 flex items-center justify-center">
          <motion.p
            animate={{ opacity: [0.4, 1, 0.4] }}
            transition={{ duration: 1.4, repeat: Infinity }}
            className="text-2xl font-bold"
            style={{ fontFamily: "var(--font-lilita)" }}
          >
            🪿 Gathering the flock...
          </motion.p>
        </div>
      )}

      {/* ── Config ── */}
      {phase === "config" && (
        <div className="flex-1 flex items-center justify-center p-6">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="w-full max-w-sm flex flex-col gap-6 rounded-3xl p-8"
            style={{ background: "#fffbee", border: "4px solid #1a1a1a", boxShadow: "8px 8px 0 #1a1a1a" }}
          >
            <h2 className="text-2xl text-center" style={{ fontFamily: "var(--font-lilita)", color: "#c04bff" }}>
              Simulation Settings
            </h2>

            {/* Participant count */}
            <div className="flex flex-col gap-2">
              <div className="flex justify-between items-baseline">
                <label className="text-sm font-bold uppercase tracking-wide">🪿 Participants</label>
                <span className="text-2xl font-black" style={{ fontFamily: "var(--font-lilita)", color: "#ff1f7d" }}>
                  {configCount}
                </span>
              </div>
              <input
                type="range"
                min={2}
                max={allProfilesRef.current.length}
                value={configCount}
                onChange={(e) => {
                  const n = Number(e.target.value);
                  setConfigCount(n);
                  setConfigSpeed(autoSpeed(n));
                }}
                className="w-full accent-pink-500 cursor-pointer"
              />
              <div className="flex justify-between text-xs text-dark/40 font-semibold">
                <span>2</span><span>{allProfilesRef.current.length}</span>
              </div>
            </div>

            {/* Wander speed */}
            <div className="flex flex-col gap-2">
              <div className="flex justify-between items-baseline">
                <label className="text-sm font-bold uppercase tracking-wide">💨 Wander Speed</label>
                <span className="text-2xl font-black" style={{ fontFamily: "var(--font-lilita)", color: "#ff6b00" }}>
                  {configSpeed.toFixed(1)}
                </span>
              </div>
              <input
                type="range"
                min={0.4}
                max={3.5}
                step={0.1}
                value={configSpeed}
                onChange={(e) => setConfigSpeed(Number(e.target.value))}
                className="w-full accent-orange-400 cursor-pointer"
              />
              <div className="flex justify-between text-xs text-dark/40 font-semibold">
                <span>slow</span>
                <span className="opacity-60 text-xs">auto-suggested</span>
                <span>fast</span>
              </div>
            </div>

            <GooseButton onClick={startSimulation} size="lg" className="w-full justify-center">
              Start Simulation 🪿
            </GooseButton>
          </motion.div>
        </div>
      )}

      {/* ── Running ── */}
      {phase === "running" && (
        <div className="flex-1 flex flex-col lg:flex-row overflow-hidden min-h-0">
          {/* Room */}
          <div className="shrink-0 lg:flex-1 flex items-center justify-center p-3 lg:p-4 overflow-hidden" style={{ minHeight: 0 }}>
            <div
              className="relative overflow-hidden shrink-0"
              style={{
                width: ROOM_W,
                height: ROOM_H,
                maxWidth: "100%",
                maxHeight: "45vh",
                aspectRatio: `${ROOM_W} / ${ROOM_H}`,
                background: "#fff8b0",
                border: "4px solid #1a1a1a",
                boxShadow: "8px 8px 0 #1a1a1a",
                borderRadius: 16,
              }}
            >
              {/* Floor texture */}
              <div className="absolute inset-0 opacity-15 dot-bg" />

              {/* Emoji bursts */}
              <AnimatePresence>
                {emojiBursts.map((burst) => (
                  <motion.div
                    key={burst.id}
                    className="absolute pointer-events-none select-none text-2xl"
                    style={{ left: burst.x - 16, top: burst.y - 16 }}
                    initial={{ opacity: 1, y: 0, scale: 0.5 }}
                    animate={{ opacity: 0, y: -60, scale: 1.4 }}
                    transition={{ duration: 1, ease: "easeOut" }}
                  >
                    {burst.emoji}
                  </motion.div>
                ))}
              </AnimatePresence>

              {/* Geese */}
              {profiles.map((goose, i) => {
                const s = snap[i];
                if (!s) return null;
                const isMe = goose.user_id === myUserIdRef.current;
                return (
                  <motion.div
                    key={goose.user_id}
                    className="absolute"
                    animate={{ x: s.x - AVATAR_R, y: s.y - AVATAR_R }}
                    transition={{ type: "tween", ease: "linear", duration: 0.05 }}
                    style={{ width: AVATAR_R * 2, height: AVATAR_R * 2 }}
                  >
                    {/* "YOU" glow ring for the current user */}
                    {isMe && !s.inConversation && (
                      <div
                        className="absolute inset-0 rounded-full animate-ping"
                        style={{ background: "#ffe600", opacity: 0.4 }}
                      />
                    )}
                    {/* Pulse ring during conversation */}
                    {s.inConversation && (
                      <div
                        className="absolute inset-0 rounded-full animate-ping"
                        style={{ background: "#ffe600", opacity: 0.55 }}
                      />
                    )}
                    {/* Avatar */}
                    <div
                      className="absolute inset-0 rounded-full overflow-hidden"
                      style={{
                        border: `3px solid ${s.inConversation ? "#ff6b00" : isMe ? "#ffe600" : "#1a1a1a"}`,
                        boxShadow: s.inConversation
                          ? "0 0 0 3px #ffe600"
                          : isMe
                          ? "0 0 0 3px #1a1a1a, 0 0 12px 4px #ffe600"
                          : "2px 2px 0 #1a1a1a",
                      }}
                    >
                      {goose.goose_img ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={goose.goose_img}
                          alt={goose.name}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <GooseSVG size={AVATAR_R * 2} bodyColor="#fffde0" beakColor="#ff6b00" />
                      )}
                    </div>
                    {/* Speech bubble */}
                    {s.inConversation && (
                      <div
                        className="absolute text-sm select-none"
                        style={{
                          top: -22,
                          left: "50%",
                          transform: "translateX(-50%)",
                        }}
                      >
                        💬
                      </div>
                    )}
                    {/* "YOU" badge */}
                    {isMe && !s.inConversation && (
                      <div
                        className="absolute select-none font-bold"
                        style={{
                          top: -20,
                          left: "50%",
                          transform: "translateX(-50%)",
                          fontSize: 9,
                          background: "#ffe600",
                          border: "1.5px solid #1a1a1a",
                          borderRadius: 4,
                          padding: "1px 4px",
                          color: "#1a1a1a",
                          whiteSpace: "nowrap",
                        }}
                      >
                        YOU
                      </div>
                    )}
                    {/* Name tag */}
                    <div
                      className="absolute whitespace-nowrap font-bold select-none"
                      style={{
                        bottom: -17,
                        left: "50%",
                        transform: "translateX(-50%)",
                        fontSize: 9,
                        color: isMe ? "#c04bff" : "#1a1a1a",
                        fontWeight: isMe ? 900 : undefined,
                      }}
                    >
                      {goose.name.split(" ")[0]}
                    </div>
                  </motion.div>
                );
              })}
            </div>
          </div>

          {/* Interaction Log */}
          <div
            className="flex-1 lg:flex-none lg:w-80 flex flex-col min-h-0 overflow-hidden"
            style={{ borderTop: "4px solid #1a1a1a" }}
          >
            <div
              className="px-4 py-2.5 font-bold text-sm uppercase tracking-wide shrink-0"
              style={{ background: "#ffe600", borderBottom: "3px solid #1a1a1a" }}
            >
              🗒️ Interaction Log ({log.length})
            </div>
            <div className="flex-1 overflow-y-auto">
              <AnimatePresence initial={false}>
                {log.map((entry) => (
                  <motion.div
                    key={entry.id}
                    initial={{ opacity: 0, x: 16 }}
                    animate={{ opacity: 1, x: 0 }}
                    className="border-b"
                    style={{
                      borderColor: "rgba(26,26,26,0.12)",
                      background: entry.status === "streaming" ? "rgba(255,230,0,0.1)" : undefined,
                    }}
                  >
                    {/* Header row */}
                    <div className="px-3 py-2 flex items-center gap-2">
                      <div className="flex -space-x-2 shrink-0">
                        {[entry.imgA, entry.imgB].map((img, idx) => (
                          <div
                            key={idx}
                            className="w-7 h-7 rounded-full overflow-hidden shrink-0"
                            style={{ border: "2px solid #1a1a1a" }}
                          >
                            {img ? (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img src={img} className="w-full h-full object-cover" alt="" />
                            ) : (
                              <div className="w-full h-full" style={{ background: "#ccf5ff" }} />
                            )}
                          </div>
                        ))}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-xs font-bold truncate">
                          {entry.nameA} × {entry.nameB}
                        </p>
                        {entry.status === "pending" && (
                          <p className="text-xs text-dark/40 animate-pulse">talking...</p>
                        )}
                        {entry.status === "streaming" && (
                          <p className="text-xs font-semibold animate-pulse" style={{ color: "#ff6b00" }}>
                            💬 live
                          </p>
                        )}
                        {entry.status === "done" && entry.outcome && (
                          <p className="text-xs font-semibold truncate" style={{ color: OUTCOME_COLOR[entry.outcome] }}>
                            {OUTCOME_EMOJI[entry.outcome]} {entry.summary}
                          </p>
                        )}
                      </div>
                    </div>

                    {/* Dialogue — always visible once lines start arriving */}
                    {((entry.dialogue && entry.dialogue.length > 0) || entry.streamingLine) && (
                      <div className="px-3 pb-3 flex flex-col gap-1.5" style={{ background: "rgba(0,0,0,0.03)" }}>
                        {(entry.dialogue ?? []).map((line, i) => (
                          <motion.div
                            key={i}
                            initial={{ opacity: 0, x: -4 }}
                            animate={{ opacity: 1, x: 0 }}
                            className="text-xs"
                          >
                            <span className="font-bold">{line.speaker}:</span>{" "}
                            <span className="text-dark/75">{line.text}</span>
                          </motion.div>
                        ))}
                        {entry.streamingLine && (
                          <div className="text-xs text-dark/40 italic">
                            {entry.streamingLine}
                            <span className="inline-block w-1.5 h-3 ml-0.5 bg-current animate-pulse align-middle" />
                          </div>
                        )}
                        {entry.status === "done" && entry.outcome && (
                          <div
                            className="mt-1 px-2 py-0.5 rounded-full text-xs font-bold self-start"
                            style={{
                              background: OUTCOME_COLOR[entry.outcome],
                              border: "1.5px solid #1a1a1a",
                              color: entry.outcome === "neutral" ? "#444" : "#1a1a1a",
                            }}
                          >
                            {OUTCOME_EMOJI[entry.outcome]} {entry.outcome}
                          </div>
                        )}
                      </div>
                    )}
                  </motion.div>
                ))}
              </AnimatePresence>
              {log.length === 0 && (
                <p className="text-xs text-dark/40 text-center py-10 px-4 italic">
                  Waiting for geese to meet...
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ── Ended ── */}
      {phase === "ended" && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="flex-1 flex flex-col items-center px-4 py-8 gap-8 overflow-y-auto"
        >
          <motion.h2
            initial={{ opacity: 0, y: -16 }}
            animate={{ opacity: 1, y: 0 }}
            className="text-3xl md:text-4xl text-center"
            style={{
              fontFamily: "var(--font-lilita), Impact, sans-serif",
              color: "#ff1f7d",
              WebkitTextStroke: "1px #1a1a1a",
            }}
          >
            🪿 Simulation Complete!
          </motion.h2>

          <p className="text-sm font-semibold text-dark/50 -mt-4">
            {log.length} conversations · {log.filter((l) => l.outcome === "positive").length} positive ·{" "}
            {log.filter((l) => l.outcome === "negative").length} negative ·{" "}
            {log.filter((l) => l.outcome === "neutral").length} neutral
          </p>

          <div className="w-full max-w-5xl flex flex-col lg:flex-row gap-8 items-start justify-center">
            {/* Relationship Graph */}
            <motion.div
              initial={{ opacity: 0, scale: 0.92 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: 0.15 }}
              className="flex flex-col items-center gap-3"
            >
              <h3
                className="font-bold text-xl"
                style={{ fontFamily: "var(--font-lilita)" }}
              >
                Relationship Web
              </h3>
              <div
                className="rounded-2xl overflow-hidden"
                style={{
                  border: "3px solid #1a1a1a",
                  boxShadow: "6px 6px 0 #1a1a1a",
                  background: "#fff8b0",
                }}
              >
                <svg width="440" height="440" viewBox="0 0 440 440">
                  <defs>
                    {graphNodes.map((n, i) => (
                      <clipPath key={i} id={`gclip-${i}`}>
                        <circle cx={n.cx} cy={n.cy} r={22} />
                      </clipPath>
                    ))}
                  </defs>

                  {/* Edges */}
                  {graphNodes.map((a, i) =>
                    graphNodes.slice(i + 1).map((b, jj) => {
                      const j = i + 1 + jj;
                      const key = pairKey(a.goose.user_id, b.goose.user_id);
                      const count = finalCounts.get(key) ?? 0;
                      if (count === 0) return null;
                      const score = finalScores.get(key) ?? 0;
                      const color =
                        score > 0 ? "#8aff3c" : score < 0 ? "#ff1f7d" : "#bbb";
                      const strokeWidth = Math.min(1.5 + count * 0.7, 5);
                      const opacity = Math.min(0.5 + Math.abs(score) * 0.15, 1);
                      return (
                        <line
                          key={`${i}-${j}`}
                          x1={a.cx}
                          y1={a.cy}
                          x2={b.cx}
                          y2={b.cy}
                          stroke={color}
                          strokeWidth={strokeWidth}
                          opacity={opacity}
                        />
                      );
                    })
                  )}

                  {/* Nodes */}
                  {graphNodes.map((n, i) => (
                    <g key={i}>
                      {n.goose.goose_img ? (
                        <image
                          href={n.goose.goose_img}
                          x={n.cx - 22}
                          y={n.cy - 22}
                          width={44}
                          height={44}
                          clipPath={`url(#gclip-${i})`}
                          preserveAspectRatio="xMidYMid slice"
                        />
                      ) : (
                        <circle cx={n.cx} cy={n.cy} r={22} fill="#ccf5ff" />
                      )}
                      <circle
                        cx={n.cx}
                        cy={n.cy}
                        r={22}
                        fill="none"
                        stroke="#1a1a1a"
                        strokeWidth={2.5}
                      />
                      <text
                        x={n.cx}
                        y={n.cy + 35}
                        textAnchor="middle"
                        fontSize={9}
                        fontWeight="bold"
                        fill="#1a1a1a"
                      >
                        {n.goose.name.split(" ")[0]}
                      </text>
                    </g>
                  ))}
                </svg>
              </div>
              {/* Legend */}
              <div className="flex gap-5 text-xs font-semibold">
                {(
                  [
                    ["#8aff3c", "Positive"],
                    ["#ff1f7d", "Negative"],
                    ["#bbb", "Neutral"],
                  ] as [string, string][]
                ).map(([color, label]) => (
                  <span key={label} className="flex items-center gap-1.5">
                    <span
                      className="inline-block rounded"
                      style={{ width: 14, height: 3, background: color }}
                    />
                    {label}
                  </span>
                ))}
              </div>
            </motion.div>

            {/* Top Pairs + Your Connections side by side */}
            <motion.div
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: 0.25 }}
              className="flex flex-col gap-5 w-full lg:flex-1"
            >
              <div className="flex flex-col sm:flex-row gap-5 items-start">
                {/* Top Pairs */}
                <div className="flex-1 min-w-0">
                  <h3
                    className="font-bold text-xl mb-3"
                    style={{ fontFamily: "var(--font-lilita)" }}
                  >
                    🏆 Top Pairs
                  </h3>
                  {topPairs.length === 0 ? (
                    <p className="text-sm text-dark/50 italic">
                      No positive connections this time...
                    </p>
                  ) : (
                    <div className="flex flex-col gap-2">
                      {topPairs.map(({ gooseA, gooseB, score, count }, i) => (
                        <div
                          key={i}
                          className="flex items-center gap-3 px-3 py-2.5 rounded-xl"
                          style={{
                            background: i === 0 ? "#ffe600" : "#fff8b0",
                            border: "2.5px solid #1a1a1a",
                            boxShadow: "3px 3px 0 #1a1a1a",
                          }}
                        >
                          <span className="text-lg">
                            {i === 0 ? "🥇" : i === 1 ? "🥈" : "🥉"}
                          </span>
                          <div className="flex -space-x-2">
                            {[gooseA!, gooseB!].map((g, idx) => (
                              <div
                                key={idx}
                                className="w-8 h-8 rounded-full overflow-hidden shrink-0"
                                style={{ border: "2px solid #1a1a1a" }}
                              >
                                {g.goose_img ? (
                                  // eslint-disable-next-line @next/next/no-img-element
                                  <img
                                    src={g.goose_img}
                                    className="w-full h-full object-cover"
                                    alt=""
                                  />
                                ) : (
                                  <div
                                    className="w-full h-full"
                                    style={{ background: "#ccf5ff" }}
                                  />
                                )}
                              </div>
                            ))}
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="text-xs font-bold truncate">
                              {gooseA!.name} × {gooseB!.name}
                            </p>
                            <p className="text-xs text-dark/55">
                              {score > 0 ? "+" : ""}
                              {score} pt{Math.abs(score) !== 1 ? "s" : ""} · {count} chat
                              {count !== 1 ? "s" : ""}
                            </p>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* My Connections */}
                <div className="flex-1 min-w-0">
                  <h3
                    className="font-bold text-xl mb-3"
                    style={{ fontFamily: "var(--font-lilita)" }}
                  >
                    🪿 Your Connections
                  </h3>
                  {myPairs.length === 0 ? (
                    <p className="text-sm text-dark/50 italic">
                      You didn't connect with anyone... honk louder next time.
                    </p>
                  ) : (
                    <div className="flex flex-col gap-2">
                      {myPairs.map(({ other, score, count }, i) => (
                        <div
                          key={i}
                          className="flex items-center gap-3 px-3 py-2.5 rounded-xl"
                          style={{
                            background: score > 0 ? "#e8ffcc" : score < 0 ? "#ffe0ea" : "#f0f0f0",
                            border: `2.5px solid ${score > 0 ? "#8aff3c" : score < 0 ? "#ff1f7d" : "#aaa"}`,
                            boxShadow: `3px 3px 0 ${score > 0 ? "#8aff3c" : score < 0 ? "#ff1f7d" : "#aaa"}`,
                          }}
                        >
                          <span className="text-lg">
                            {score > 0 ? "💚" : score < 0 ? "💔" : "😐"}
                          </span>
                          <div
                            className="w-8 h-8 rounded-full overflow-hidden shrink-0"
                            style={{
                              border: `2px solid ${score > 0 ? "#8aff3c" : score < 0 ? "#ff1f7d" : "#aaa"}`,
                            }}
                          >
                            {other!.goose_img ? (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img
                                src={other!.goose_img}
                                className="w-full h-full object-cover"
                                alt=""
                              />
                            ) : (
                              <div className="w-full h-full" style={{ background: "#ccf5ff" }} />
                            )}
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="text-xs font-bold truncate">{other!.name}</p>
                            <p className="text-xs text-dark/55">
                              {score > 0 ? "+" : ""}
                              {score} pt{Math.abs(score) !== 1 ? "s" : ""} · {count} chat
                              {count !== 1 ? "s" : ""}
                            </p>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              <div className="flex gap-3 flex-wrap">
                <GooseButton variant="secondary" onClick={() => router.push("/profile")}>
                  ← Profile
                </GooseButton>
                <GooseButton onClick={() => window.location.reload()}>
                  Run Again 🪿
                </GooseButton>
              </div>
            </motion.div>
          </div>
        </motion.div>
      )}
    </main>
  );
}
