"use client";

import { useEffect, useRef, useState, useCallback, memo } from "react";
import { useRouter, useParams } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import GooseSVG from "@/components/GooseSVG";
import { createClient } from "@/lib/supabase/client";
import { goosifyAudioFull } from "@/lib/gooseAudio";
import { uploadVoiceMessage } from "@/utils/supabase";

interface Message {
  id: string;
  sender_id: string;
  recipient_id: string;
  audio_url: string;
  created_at: string;
}

interface Profile {
  user_id: string;
  name: string | null;
  goose_img: string | null;
}

type RecordState = "idle" | "recording" | "processing";

function formatMessageTime(iso: string): string {
  if (!iso) return "—";
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return "—";
    return d.toLocaleTimeString(undefined, {
      hour: "numeric",
      minute: "2-digit",
    });
  } catch {
    return "—";
  }
}

function normalizeMessageRow(raw: Record<string, unknown>): Message {
  return {
    id: String(raw.id),
    sender_id: String(raw.sender_id),
    recipient_id: String(raw.recipient_id),
    audio_url: String(raw.audio_url),
    created_at:
      typeof raw.created_at === "string" && raw.created_at
        ? raw.created_at
        : new Date().toISOString(),
  };
}

function sameCalendarDay(a: string, b: string): boolean {
  const da = new Date(a);
  const db = new Date(b);
  return (
    da.getFullYear() === db.getFullYear() &&
    da.getMonth() === db.getMonth() &&
    da.getDate() === db.getDate()
  );
}

function isTodayLocal(iso: string): boolean {
  const d = new Date(iso);
  const t = new Date();
  return d.getFullYear() === t.getFullYear() && d.getMonth() === t.getMonth() && d.getDate() === t.getDate();
}

function formatDayDividerLabel(iso: string): string {
  const d = new Date(iso);
  const now = new Date();
  if (isTodayLocal(iso)) return "Today";
  const y = new Date(now);
  y.setDate(y.getDate() - 1);
  if (
    d.getFullYear() === y.getFullYear() &&
    d.getMonth() === y.getMonth() &&
    d.getDate() === y.getDate()
  ) {
    return "Yesterday";
  }
  return d.toLocaleDateString(undefined, {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: d.getFullYear() !== now.getFullYear() ? "numeric" : undefined,
  });
}

function formatDurationSeconds(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) return "—:——";
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${s.toString().padStart(2, "0")}`;
}

/** Loads duration from audio URL (metadata only), WhatsApp-style length for voice notes. */
const VoiceNoteDuration = memo(function VoiceNoteDuration({ src }: { src: string }) {
  const [seconds, setSeconds] = useState<number | null>(null);

  useEffect(() => {
    let cancelled = false;
    const a = new Audio();
    a.preload = "metadata";
    a.crossOrigin = "anonymous";

    const applyDuration = () => {
      if (cancelled) return;
      const d = a.duration;
      setSeconds(Number.isFinite(d) ? d : null);
    };

    const onErrCors = () => {
      a.removeEventListener("loadedmetadata", applyDuration);
      a.removeEventListener("error", onErrCors);
      a.removeAttribute("crossOrigin");
      a.addEventListener("loadedmetadata", applyDuration);
      a.addEventListener("error", () => {
        if (!cancelled) setSeconds(null);
      });
      a.src = src;
    };

    a.addEventListener("loadedmetadata", applyDuration);
    a.addEventListener("error", onErrCors);
    a.src = src;

    return () => {
      cancelled = true;
      a.removeEventListener("loadedmetadata", applyDuration);
      a.removeEventListener("error", onErrCors);
      a.pause();
      a.src = "";
      a.removeAttribute("src");
    };
  }, [src]);

  return (
    <span className="tabular-nums" aria-label={seconds != null ? `Length ${formatDurationSeconds(seconds)}` : undefined}>
      {seconds == null ? "···" : formatDurationSeconds(seconds)}
    </span>
  );
});

export default function ChatPage() {
  const router = useRouter();
  const params = useParams();
  const recipientId = params.userId as string;

  const [myId, setMyId] = useState<string | null>(null);
  const [partner, setPartner] = useState<Profile | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [loading, setLoading] = useState(true);
  const [recordState, setRecordState] = useState<RecordState>("idle");
  const [playingId, setPlayingId] = useState<string | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  useEffect(() => {
    const supabase = createClient();
    let channel: ReturnType<typeof supabase.channel> | null = null;
    let cleanedUp = false;

    async function load() {
      const { data: { user } } = await supabase.auth.getUser();
      if (cleanedUp) return;
      if (!user) { router.push("/login"); return; }

      const userId = user.id;
      setMyId(userId);

      const [{ data: partnerData }, { data: msgData }] = await Promise.all([
        supabase.from("profiles").select("user_id, name, goose_img").eq("user_id", recipientId).single(),
        supabase
          .from("messages")
          .select("*")
          .or(
            `and(sender_id.eq.${userId},recipient_id.eq.${recipientId}),and(sender_id.eq.${recipientId},recipient_id.eq.${userId})`
          )
          .order("created_at"),
      ]);

      if (cleanedUp) return;
      setPartner(partnerData ?? null);
      setMessages(msgData ?? []);
      setLoading(false);

      channel = supabase.channel(`chat-${[userId, recipientId].sort().join("-")}-${Date.now()}`);
      channel
        .on(
          "postgres_changes",
          { event: "INSERT", schema: "public", table: "messages" },
          async (payload) => {
            const raw = payload.new as Record<string, unknown>;
            const senderId = String(raw.sender_id ?? "");
            const recipId = String(raw.recipient_id ?? "");
            if (recipId !== userId || senderId !== recipientId) return;

            let msg = normalizeMessageRow(raw);
            if (!raw.created_at || typeof raw.created_at !== "string") {
              const { data: row } = await supabase.from("messages").select("*").eq("id", msg.id).single();
              if (row) msg = row as Message;
            }
            setMessages((prev) => (prev.some((m) => m.id === msg.id) ? prev : [...prev, msg]));
          },
        )
        .subscribe();
    }

    load();

    return () => {
      cleanedUp = true;
      if (channel) supabase.removeChannel(channel);
    };
  }, [router, recipientId]);

  const startRecording = useCallback(async () => {
    if (recordState !== "idle") return;
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    const recorder = new MediaRecorder(stream);
    chunksRef.current = [];
    recorder.ondataavailable = (e) => chunksRef.current.push(e.data);
    recorder.start();
    mediaRecorderRef.current = recorder;
    setRecordState("recording");
  }, [recordState]);

  const stopAndSend = useCallback(async () => {
    const recorder = mediaRecorderRef.current;
    if (!recorder || recordState !== "recording") return;

    await new Promise<void>((resolve) => {
      recorder.onstop = () => resolve();
      recorder.stop();
      recorder.stream.getTracks().forEach((t) => t.stop());
    });

    setRecordState("processing");

    try {
      const raw = new Blob(chunksRef.current, { type: "audio/webm" });
      const goosified = await goosifyAudioFull(raw);
      const audioUrl = await uploadVoiceMessage(goosified, myId!);

      const supabase = createClient();
      const { data, error } = await supabase
        .from("messages")
        .insert({ sender_id: myId, recipient_id: recipientId, audio_url: audioUrl })
        .select()
        .single();

      if (!error && data) {
        setMessages((prev) => [...prev, data as Message]);
      }
    } catch (err) {
      console.error("Failed to send message:", err);
    }

    setRecordState("idle");
  }, [recordState, myId, recipientId]);

  async function playMessage(msg: Message) {
    if (playingId === msg.id) return;
    setPlayingId(msg.id);
    const audio = new Audio(msg.audio_url);
    audio.onended = () => setPlayingId(null);
    audio.onerror = () => setPlayingId(null);
    await audio.play().catch(() => setPlayingId(null));
  }

  if (loading) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center bg-[#fffbee]">
        <motion.p
          animate={{ opacity: [0.4, 1, 0.4] }}
          transition={{ duration: 1.4, repeat: Infinity }}
          className="font-bold text-xl"
          style={{ color: "#c04bff" }}
        >
          Tuning honks...
        </motion.p>
      </div>
    );
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col bg-[#fffbee]">

      {/* Header */}
      <div
        className="flex shrink-0 items-center gap-3 px-4 py-4"
        style={{ background: "#c04bff", borderBottom: "4px solid #1a1a1a" }}
      >
        <button
          type="button"
          onClick={() => router.push("/messages")}
          className="shrink-0 cursor-pointer text-xl font-bold text-white md:hidden"
          aria-label="Back to inbox"
        >
          ←
        </button>
        <div
          className="w-10 h-10 rounded-xl overflow-hidden flex-shrink-0 flex items-center justify-center"
          style={{ border: "2px solid #1a1a1a", background: "#ccf5ff" }}
        >
          {partner?.goose_img
            // eslint-disable-next-line @next/next/no-img-element
            ? <img src={partner.goose_img} alt="goose" className="w-full h-full object-cover" />
            : <GooseSVG size={28} />
          }
        </div>
        <h1
          className="text-2xl text-white flex-1 truncate"
          style={{ fontFamily: "var(--font-lilita), Impact, sans-serif", WebkitTextStroke: "1px #1a1a1a" }}
        >
          {partner?.name ?? "Unnamed Goose"}
        </h1>
      </div>

      {/* Messages */}
      <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto p-4">
        <AnimatePresence initial={false}>
          {messages.map((msg, i) => {
            const isMine = msg.sender_id === myId;
            const isPlaying = playingId === msg.id;
            const prev = messages[i - 1];
            const showDayDivider = !prev || !sameCalendarDay(prev.created_at, msg.created_at);
            const metaColor = isMine ? "rgba(26,26,26,0.55)" : "rgba(255,255,255,0.85)";

            return (
              <div key={msg.id} className="flex flex-col gap-1">
                {showDayDivider ? (
                  <div className="flex justify-center py-2">
                    <span
                      className="px-3 py-1 rounded-full text-xs font-bold"
                      style={{
                        background: "rgba(26,26,26,0.08)",
                        border: "1.5px solid rgba(26,26,26,0.12)",
                        color: "#1a1a1a",
                      }}
                    >
                      {formatDayDividerLabel(msg.created_at)}
                    </span>
                  </div>
                ) : null}

                <motion.div
                  initial={{ opacity: 0, y: 12, scale: 0.95 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  className={`flex ${isMine ? "justify-end" : "justify-start"}`}
                >
                  <div
                    className={`flex max-w-[72%] flex-col gap-0.5 ${isMine ? "items-end" : "items-start"}`}
                  >
                    <motion.button
                      animate={isPlaying ? { scale: [1, 1.05, 1] } : { scale: 1 }}
                      transition={isPlaying ? { duration: 0.6, repeat: Infinity } : {}}
                      onClick={() => void playMessage(msg)}
                      className="flex items-center gap-2 px-4 py-3 rounded-2xl cursor-pointer font-bold"
                      style={{
                        background: isMine ? "#8aff3c" : "#c04bff",
                        color: isMine ? "#1a1a1a" : "white",
                        border: "3px solid #1a1a1a",
                        boxShadow: "3px 3px 0 #1a1a1a",
                      }}
                    >
                      <span className="text-xl">{isPlaying ? "🔊" : "🪿"}</span>
                      <span className="text-sm">{isPlaying ? "playing..." : "tap to honk"}</span>
                    </motion.button>

                    <div
                      className="flex items-center gap-1.5 px-1 text-[11px] font-semibold tabular-nums"
                      style={{ color: metaColor }}
                    >
                      <VoiceNoteDuration src={msg.audio_url} />
                      <span aria-hidden className="opacity-60">
                        ·
                      </span>
                      <time dateTime={msg.created_at}>{formatMessageTime(msg.created_at)}</time>
                    </div>
                  </div>
                </motion.div>
              </div>
            );
          })}
        </AnimatePresence>

        {messages.length === 0 && (
          <div className="flex-1 flex flex-col items-center justify-center gap-2 py-16">
            <span className="text-5xl">🪿</span>
            <p className="font-semibold text-sm" style={{ color: "#1a1a1a80" }}>
              No honks yet. Send the first one!
            </p>
          </div>
        )}

        <div ref={bottomRef} />
      </div>

      {/* Recording bar — compact row, matches inbox tone */}
      <div
        className="shrink-0 border-t border-[#1a1a1a]/15 bg-[#faf6e8] px-3 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:px-5"
        style={{ boxShadow: "inset 0 1px 0 rgba(255,255,255,0.6)" }}
      >
        <div className="mx-auto flex max-w-xl flex-row items-center justify-between gap-3 sm:justify-center sm:gap-6">
          <p className="min-w-0 flex-1 text-left text-xs font-semibold leading-snug text-dark/55 sm:flex-none sm:max-w-[14rem] sm:text-center sm:text-sm">
            {recordState === "processing" ? (
              <motion.span
                animate={{ opacity: [0.55, 1, 0.55] }}
                transition={{ duration: 1, repeat: Infinity }}
                className="font-bold"
                style={{ color: "#ff6b00" }}
              >
                Goosifying your honk…
              </motion.span>
            ) : recordState === "recording" ? (
              <span className="text-[#ff1f7d]">Recording — tap the button to send</span>
            ) : (
              <span>Tap to record, tap again to send</span>
            )}
          </p>

          <motion.button
            type="button"
            onClick={() => {
              if (recordState === "idle") void startRecording();
              else if (recordState === "recording") void stopAndSend();
            }}
            animate={
              recordState === "recording"
                ? { scale: [1, 1.06, 1] }
                : {}
            }
            transition={recordState === "recording" ? { duration: 0.85, repeat: Infinity } : {}}
            disabled={recordState === "processing"}
            aria-label={
              recordState === "processing"
                ? "Sending"
                : recordState === "recording"
                  ? "Send honk"
                  : "Record honk"
            }
            className="flex h-[3.25rem] w-[3.25rem] shrink-0 items-center justify-center rounded-full text-2xl transition-opacity disabled:cursor-not-allowed disabled:opacity-45 sm:h-16 sm:w-16 sm:text-3xl"
            style={{
              background: recordState === "recording" ? "#ff1f7d" : "#ff6b00",
              border: "3px solid #1a1a1a",
              boxShadow: "3px 3px 0 #1a1a1a",
            }}
          >
            {recordState === "processing" ? "⏳" : recordState === "recording" ? "⏹️" : "🎙️"}
          </motion.button>
        </div>
      </div>
    </div>
  );
}
