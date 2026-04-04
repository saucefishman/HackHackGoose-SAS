"use client";

import { useRef, useState } from "react";
import { goosifyAudioFull } from "@/lib/gooseAudio";

type Status = "idle" | "recording" | "processing" | "done" | "error";

export default function TestPage() {
  const [status, setStatus] = useState<Status>("idle");
  const [error, setError] = useState<string | null>(null);
  const [outputUrl, setOutputUrl] = useState<string | null>(null);
  const [voiceId, setVoiceId] = useState("mlpjixvxid0bzMXSgXQc");

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);

  async function startRecording() {
    setError(null);
    setOutputUrl(null);
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    const recorder = new MediaRecorder(stream);
    chunksRef.current = [];
    recorder.ondataavailable = (e) => chunksRef.current.push(e.data);
    recorder.start();
    mediaRecorderRef.current = recorder;
    setStatus("recording");
  }

  async function stopAndProcess() {
    const recorder = mediaRecorderRef.current;
    if (!recorder) return;

    await new Promise<void>((resolve) => {
      recorder.onstop = () => resolve();
      recorder.stop();
      recorder.stream.getTracks().forEach((t) => t.stop());
    });

    setStatus("processing");
    try {
      const raw = new Blob(chunksRef.current, { type: "audio/webm" });
      const result = await goosifyAudioFull(raw, voiceId || undefined);
      setOutputUrl(URL.createObjectURL(result));
      setStatus("done");
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setStatus("error");
    }
  }

  async function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setOutputUrl(null);
    setStatus("processing");
    try {
      const result = await goosifyAudioFull(file, voiceId || undefined);
      setOutputUrl(URL.createObjectURL(result));
      setStatus("done");
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
      setStatus("error");
    }
    e.target.value = "";
  }

  return (
    <main style={{ fontFamily: "monospace", maxWidth: 600, margin: "60px auto", padding: "0 20px" }}>
      <h1 style={{ fontSize: 22, marginBottom: 8 }}>goosify pipeline tester</h1>
      <p style={{ color: "#888", fontSize: 13, marginBottom: 24 }}>
        ElevenLabs STS → pitch/rate warp
      </p>

      <label style={{ display: "block", marginBottom: 16 }}>
        <span style={{ fontSize: 13, color: "#aaa" }}>voice id</span>
        <input
          type="text"
          value={voiceId}
          onChange={(e) => setVoiceId(e.target.value)}
          style={{
            display: "block",
            width: "100%",
            marginTop: 4,
            padding: "6px 10px",
            fontFamily: "monospace",
            fontSize: 13,
            background: "#111",
            color: "#fff",
            border: "1px solid #333",
            borderRadius: 4,
            boxSizing: "border-box",
          }}
        />
      </label>

      <div style={{ display: "flex", gap: 10, marginBottom: 24, flexWrap: "wrap" }}>
        {status !== "recording" ? (
          <button onClick={startRecording} disabled={status === "processing"} style={btnStyle("#1a1a1a")}>
            record mic
          </button>
        ) : (
          <button onClick={stopAndProcess} style={btnStyle("#7f1d1d")}>
            stop + process
          </button>
        )}

        <label style={{ ...btnStyle("#1a1a1a"), cursor: "pointer" }}>
          upload file
          <input
            type="file"
            accept="audio/*"
            style={{ display: "none" }}
            onChange={handleFileUpload}
            disabled={status === "processing" || status === "recording"}
          />
        </label>
      </div>

      {status === "recording" && (
        <p style={{ color: "#f97316", fontSize: 13 }}>recording… press stop when done</p>
      )}
      {status === "processing" && (
        <p style={{ color: "#facc15", fontSize: 13 }}>processing…</p>
      )}
      {status === "error" && (
        <p style={{ color: "#f87171", fontSize: 13 }}>error: {error}</p>
      )}

      {outputUrl && (
        <div style={{ marginTop: 16 }}>
          <p style={{ fontSize: 13, color: "#aaa", marginBottom: 8 }}>output</p>
          {/* eslint-disable-next-line jsx-a11y/media-has-caption */}
          <audio controls src={outputUrl} style={{ width: "100%" }} />
          <a
            href={outputUrl}
            download="goosified.mp3"
            style={{ display: "inline-block", marginTop: 10, fontSize: 12, color: "#60a5fa" }}
          >
            download mp3
          </a>
        </div>
      )}
    </main>
  );
}

function btnStyle(bg: string): React.CSSProperties {
  return {
    padding: "8px 16px",
    background: bg,
    color: "#fff",
    border: "1px solid #333",
    borderRadius: 4,
    fontFamily: "monospace",
    fontSize: 13,
    cursor: "pointer",
  };
}
