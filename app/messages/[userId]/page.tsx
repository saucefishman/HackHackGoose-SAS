"use client";

import { useEffect, useRef, useState, useCallback } from "react";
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
          {
            event: "INSERT",
            schema: "public",
            table: "messages",
            filter: `recipient_id=eq.${userId}`,
          },
          (payload) => {
            const msg = payload.new as Message;
            if (msg.sender_id !== recipientId) return;
            setMessages((prev) =>
              prev.some((m) => m.id === msg.id) ? prev : [...prev, msg]
            );
          }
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
      <main
        className="min-h-screen flex items-center justify-center sm:pt-[calc(var(--navbar-h)+var(--navbar-offset))]"
        style={{ background: "#fffbee" }}
      >
        <motion.p
          animate={{ opacity: [0.4, 1, 0.4] }}
          transition={{ duration: 1.4, repeat: Infinity }}
          className="font-bold text-xl"
          style={{ color: "#c04bff" }}
        >
          Tuning honks...
        </motion.p>
      </main>
    );
  }

  return (
    <main
      className="min-h-screen flex flex-col sm:pt-[calc(var(--navbar-h)+var(--navbar-offset))]"
      style={{ background: "#fffbee" }}
    >

      {/* Header */}
      <div
        className="px-4 py-4 flex items-center gap-3"
        style={{ background: "#c04bff", borderBottom: "4px solid #1a1a1a" }}
      >
        <button
          onClick={() => router.push("/messages")}
          className="text-white font-bold text-xl cursor-pointer"
        >←</button>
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
      <div className="flex-1 overflow-y-auto flex flex-col gap-3 p-4">
        <AnimatePresence initial={false}>
          {messages.map((msg) => {
            const isMine = msg.sender_id === myId;
            const isPlaying = playingId === msg.id;
            return (
              <motion.div
                key={msg.id}
                initial={{ opacity: 0, y: 12, scale: 0.95 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                className={`flex ${isMine ? "justify-end" : "justify-start"}`}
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
                    maxWidth: "72%",
                  }}
                >
                  <span className="text-xl">{isPlaying ? "🔊" : "🪿"}</span>
                  <span className="text-sm">{isPlaying ? "playing..." : "tap to honk"}</span>
                </motion.button>
              </motion.div>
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

      {/* Recording bar */}
      <div
        className="p-4 flex flex-col items-center gap-2"
        style={{ borderTop: "3px solid #1a1a1a", background: "white" }}
      >
        {recordState === "processing" && (
          <motion.p
            animate={{ opacity: [0.5, 1, 0.5] }}
            transition={{ duration: 1, repeat: Infinity }}
            className="text-sm font-bold"
            style={{ color: "#ff6b00" }}
          >
            goosifying... 🪿
          </motion.p>
        )}

        <motion.button
          onClick={() => {
            if (recordState === "idle") void startRecording();
            else if (recordState === "recording") void stopAndSend();
          }}
          animate={
            recordState === "recording"
              ? { scale: [1, 1.08, 1], background: ["#ff1f7d", "#ff6b00", "#ff1f7d"] }
              : {}
          }
          transition={recordState === "recording" ? { duration: 0.8, repeat: Infinity } : {}}
          disabled={recordState === "processing"}
          className="w-20 h-20 rounded-full flex items-center justify-center text-3xl cursor-pointer disabled:opacity-40"
          style={{
            background: recordState === "recording" ? "#ff1f7d" : "#ff6b00",
            border: "4px solid #1a1a1a",
            boxShadow: "4px 4px 0 #1a1a1a",
          }}
        >
          {recordState === "processing" ? "⏳" : recordState === "recording" ? "⏹️" : "🎙️"}
        </motion.button>

        <p className="text-xs font-semibold" style={{ color: "#1a1a1a60" }}>
          {recordState === "idle" && "tap to record"}
          {recordState === "recording" && "tap to send"}
          {recordState === "processing" && "sending..."}
        </p>
      </div>
    </main>
  );
}
