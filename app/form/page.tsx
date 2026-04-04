"use client";

import { useState, useRef, useCallback, useEffect, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { Mic, MicOff, Camera, RotateCcw } from "lucide-react";
import GooseButton from "@/components/GooseButton";
import GooseSVG from "@/components/GooseSVG";
import { goosifyAudio } from "@/lib/gooseAudio";
import { createClient } from "@/lib/supabase/client";
import { uploadPhoto, uploadPortrait, uploadAudio, upsertProfile } from "@/utils/supabase";

const MAX_RECORDING_SECONDS = 30;

function FormContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const userIdRef = useRef<string | null>(null);

  // Photo state
  const [photoDataUrl, setPhotoDataUrl] = useState<string | null>(null);
  const [cameraActive, setCameraActive] = useState(false);
  const [photoUploading, setPhotoUploading] = useState(false);
  const [photoStorageUrl, setPhotoStorageUrl] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  // Portrait state (from main branch)
  const [goosePortraitUrl, setGoosePortraitUrl] = useState<string | null>(null);
  const [portraitIssue, setPortraitIssue] = useState<"no_human" | "generic" | null>(null);
  const [goosePortraitLoading, setGoosePortraitLoading] = useState(false);
  const [goosePortraitError, setGoosePortraitError] = useState<string | null>(null);
  const [gooseImgStorageUrl, setGooseImgStorageUrl] = useState<string | null>(null);
  const portraitAbortRef = useRef<AbortController | null>(null);

  // Recording state
  const [recording, setRecording] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [audioUploading, setAudioUploading] = useState(false);
  const [audioStorageUrl, setAudioStorageUrl] = useState<string | null>(null);
  const [secondsLeft, setSecondsLeft] = useState(MAX_RECORDING_SECONDS);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Saving state
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const supabase = createClient();
    supabase.auth.getUser().then(async ({ data }) => {
      const userId = data.user?.id ?? null;
      userIdRef.current = userId;
      if (!userId) return;
      const { data: profile } = await supabase
        .from("profiles")
        .select("personality")
        .eq("user_id", userId)
        .single();
      if (profile?.personality && searchParams.get("redo") !== "true") {
        router.replace("/profile");
      }
    });
  }, [router]);

  useEffect(() => {
    if (recording && secondsLeft <= 0) {
      mediaRecorderRef.current?.stop();
      setRecording(false);
    }
  }, [recording, secondsLeft]);

  useEffect(() => {
    return () => { if (timerRef.current) clearInterval(timerRef.current); };
  }, []);

  useEffect(() => {
    if (cameraActive && videoRef.current && streamRef.current) {
      videoRef.current.srcObject = streamRef.current;
    }
  }, [cameraActive]);

  const fetchGoosePortrait = useCallback(async (imageDataUrl: string) => {
    portraitAbortRef.current?.abort();
    const ac = new AbortController();
    portraitAbortRef.current = ac;
    setGoosePortraitLoading(true);
    setGoosePortraitError(null);
    setPortraitIssue(null);
    setGoosePortraitUrl(null);
    try {
      const res = await fetch("/api/goose-portrait", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ image: imageDataUrl }),
        signal: ac.signal,
      });
      const data = (await res.json()) as {
        imageDataUrl?: string;
        error?: string;
        hint?: string;
        code?: string;
      };
      if (!res.ok) {
        if (!ac.signal.aborted) {
          const hint = data.hint ? ` ${data.hint}` : "";
          setGoosePortraitError((data.error || `Request failed (${res.status})`) + hint);
          setPortraitIssue(data.code === "NO_HUMAN" ? "no_human" : "generic");
        }
        return;
      }
      if (typeof data.imageDataUrl !== "string" || !data.imageDataUrl) {
        if (!ac.signal.aborted) {
          setGoosePortraitError("No image returned from the server.");
          setPortraitIssue("generic");
        }
        return;
      }
      if (!ac.signal.aborted) {
        setGoosePortraitUrl(data.imageDataUrl);
        // Upload portrait to storage in the background
        const userId = userIdRef.current;
        if (userId) {
          uploadPortrait(data.imageDataUrl, userId)
            .then((url: string) => {
              console.log("Portrait uploaded to:", url);
              setGooseImgStorageUrl(url);
            })
            .catch((err: unknown) => console.error("Portrait upload failed:", err));
        }
      }
    } catch (e) {
      if (e instanceof DOMException && e.name === "AbortError") return;
      if (e instanceof Error && e.name === "AbortError") return;
      if (!ac.signal.aborted) {
        setGoosePortraitError(e instanceof Error ? e.message : "Could not generate goose portrait.");
        setPortraitIssue("generic");
      }
    } finally {
      if (!ac.signal.aborted) setGoosePortraitLoading(false);
    }
  }, []);

  const handlePhotoUpload = useCallback(async (dataUrl: string) => {
    const userId = userIdRef.current;
    if (!userId) return;
    setPhotoUploading(true);
    setPhotoStorageUrl(null);
    try {
      const url = await uploadPhoto(dataUrl, userId);
      setPhotoStorageUrl(url);
    } catch (err) {
      console.error("Photo upload failed:", err);
    } finally {
      setPhotoUploading(false);
    }
  }, []);

  const startCamera = async () => {
    try {
      streamRef.current = await navigator.mediaDevices.getUserMedia({ video: true });
      setCameraActive(true);
    } catch {
      alert("Couldn't access camera. The geese are watching though.");
    }
  };

  const takePhoto = useCallback(() => {
    if (!videoRef.current) return;
    const canvas = document.createElement("canvas");
    canvas.width = videoRef.current.videoWidth;
    canvas.height = videoRef.current.videoHeight;
    canvas.getContext("2d")?.drawImage(videoRef.current, 0, 0);
    const dataUrl = canvas.toDataURL("image/jpeg", 0.92);
    setPhotoDataUrl(dataUrl);
    streamRef.current?.getTracks().forEach((t) => t.stop());
    setCameraActive(false);
    handlePhotoUpload(dataUrl);
    void fetchGoosePortrait(dataUrl);
  }, [handlePhotoUpload, fetchGoosePortrait]);

  const retakePhoto = () => {
    portraitAbortRef.current?.abort();
    setGoosePortraitUrl(null);
    setGoosePortraitError(null);
    setPortraitIssue(null);
    setGoosePortraitLoading(false);
    setPhotoDataUrl(null);
    setPhotoStorageUrl(null);
    startCamera();
  };

  const stopRecording = useCallback(() => {
    if (timerRef.current) { clearInterval(timerRef.current); timerRef.current = null; }
    mediaRecorderRef.current?.stop();
    setRecording(false);
  }, []);

  const toggleRecording = async () => {
    if (recording) { stopRecording(); return; }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mr = new MediaRecorder(stream);
      chunksRef.current = [];
      mr.ondataavailable = (e) => chunksRef.current.push(e.data);

      mr.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        if (timerRef.current) { clearInterval(timerRef.current); timerRef.current = null; }

        const rawBlob = new Blob(chunksRef.current, { type: "audio/webm" });
        // Store raw audio for Gemini analysis before goosification distorts it
        sessionStorage.setItem("goose_audio_raw", URL.createObjectURL(rawBlob));

        setProcessing(true);
        let finalBlob = rawBlob;
        try {
          finalBlob = await goosifyAudio(rawBlob);
        } catch (err) {
          console.error("Goosification failed:", err);
        }
        setAudioUrl(URL.createObjectURL(finalBlob));
        setProcessing(false);

        const userId = userIdRef.current;
        if (userId) {
          setAudioUploading(true);
          setAudioStorageUrl(null);
          try {
            const url = await uploadAudio(finalBlob, userId);
            setAudioStorageUrl(url);
          } catch (err) {
            console.error("Audio upload failed:", err);
          } finally {
            setAudioUploading(false);
          }
        }
      };

      mediaRecorderRef.current = mr;
      mr.start(250);
      setRecording(true);
      setSecondsLeft(MAX_RECORDING_SECONDS);

      timerRef.current = setInterval(() => {
        setSecondsLeft((s) => {
          if (s <= 1) { if (timerRef.current) clearInterval(timerRef.current); return 0; }
          return s - 1;
        });
      }, 1000);
    } catch {
      alert("No mic access! How will we capture your honk?!");
    }
  };

  const uploadsInProgress = photoUploading || audioUploading || (Boolean(goosePortraitUrl) && !gooseImgStorageUrl);
  const portraitGateActive = Boolean(photoDataUrl);
  const portraitReady = Boolean(goosePortraitUrl);
  const canSubmit = !saving && !uploadsInProgress && !goosePortraitLoading && (!portraitGateActive || portraitReady);

  const handleSubmit = async () => {
    if (!canSubmit) return;
    setSaving(true);

    const userId = userIdRef.current;
    if (userId) {
      await upsertProfile(userId, photoStorageUrl ?? null, audioStorageUrl ?? null, gooseImgStorageUrl ?? null);
    }

    sessionStorage.setItem("goose_photo", photoDataUrl ?? "");
    sessionStorage.setItem("goose_portrait", goosePortraitUrl ?? "");
    sessionStorage.setItem("goose_audio", audioUrl ?? "");
    router.push("/hatching");
  };



  return (
    <main className="min-h-screen flex flex-col items-center px-5 py-10 gap-8 dot-bg" style={{ background: "#fffbee" }}>

      {/* Header */}
      <motion.div initial={{ opacity: 0, y: -20 }} animate={{ opacity: 1, y: 0 }} className="text-center">
        <h1
          className="text-5xl md:text-6xl"
          style={{ fontFamily: "var(--font-lilita), Impact, sans-serif", color: "#ff6b00", WebkitTextStroke: "2px #1a1a1a" }}
        >
          Let&apos;s Goose-ify You! 🪿
        </h1>
        <p className="text-dark/60 mt-1 font-medium">We need a few things before we unleash your inner goose.</p>
      </motion.div>

      {/* Two panels */}
      <div className="w-full max-w-2xl flex flex-col md:flex-row gap-6">

        {/* Photo panel */}
        <motion.div
          initial={{ opacity: 0, x: -24, rotate: -2 }}
          animate={{ opacity: 1, x: 0, rotate: -1 }}
          transition={{ delay: 0.1, type: "spring", stiffness: 200 }}
          className="flex-1 rounded-2xl p-6 flex flex-col items-center gap-4"
          style={{ background: "#ffd6ea", border: "3px solid #1a1a1a", boxShadow: "6px 6px 0px #1a1a1a" }}
        >
          <h2 className="text-2xl font-bold text-dark">📸 Your Goose Face</h2>

          <div
            className="w-full aspect-square rounded-xl overflow-hidden flex items-center justify-center"
            style={{ border: "3px dashed #ff1f7d", background: "rgba(255,31,125,0.07)" }}
          >
            {photoDataUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={photoDataUrl} alt="Your goose face" className="w-full h-full object-cover" />
            ) : cameraActive ? (
              // eslint-disable-next-line jsx-a11y/media-has-caption
              <video ref={videoRef} autoPlay playsInline className="w-full h-full object-cover" />
            ) : (
              <div className="flex flex-col items-center gap-2 opacity-50">
                <GooseSVG size={70} bodyColor="#ff1f7d" beakColor="#ff6b00" />
                <span className="text-sm font-semibold">No face yet!</span>
              </div>
            )}
          </div>

          {!photoDataUrl ? (
            cameraActive ? (
              <GooseButton onClick={takePhoto} size="md" variant="primary">
                <Camera size={16} className="inline mr-2" />Snap! 📸
              </GooseButton>
            ) : (
              <GooseButton onClick={startCamera} size="md" variant="primary">
                <Camera size={16} className="inline mr-2" />Open Camera
              </GooseButton>
            )
          ) : portraitIssue === "no_human" && !goosePortraitLoading ? (
            <GooseButton onClick={retakePhoto} size="md" variant="primary">
              <Camera size={16} className="inline mr-2" />
              Rescan my face
            </GooseButton>
          ) : (
            <GooseButton onClick={retakePhoto} size="md" variant="secondary">
              <RotateCcw size={14} className="inline mr-2" />Retake
            </GooseButton>
          )}

          {photoDataUrl && (
            <p className="text-sm font-bold" style={{ color: photoStorageUrl ? "#22a85a" : "#ff6b00" }}>
              {photoUploading ? "⬆️ Uploading to pond..." : photoStorageUrl ? "✅ Photo saved!" : "📸 Captured"}
            </p>
          )}

          {photoDataUrl && goosePortraitLoading && (
            <p className="text-sm font-bold text-center animate-pulse" style={{ color: "#c04bff" }}>
              🪿 Checking your photo and creating your goose…
            </p>
          )}

          {photoDataUrl && !goosePortraitLoading && portraitIssue === "no_human" && (
            <p className="text-sm font-bold text-center" style={{ color: "#d97706" }}>
              ⚠️ No face detected — rescan your face to continue
            </p>
          )}

          {photoDataUrl && !goosePortraitLoading && portraitIssue !== "no_human" && !goosePortraitError && (
            <p className="text-sm font-bold" style={{ color: "#ff1f7d" }}>✅ Photo captured!</p>
          )}

          {photoDataUrl && goosePortraitError && (
            <p className="text-xs font-semibold text-center leading-snug" style={{ color: "#c2410c" }}>
              {goosePortraitError}
            </p>
          )}

          {goosePortraitUrl && !goosePortraitLoading && (
            <div className="w-full flex flex-col items-center gap-2">
              <p className="text-sm font-bold" style={{ color: "#00a8cc" }}>Your goose look-alike</p>
              <div
                className="w-full max-w-[220px] aspect-square rounded-xl overflow-hidden"
                style={{ border: "3px solid #1a1a1a", boxShadow: "4px 4px 0 #1a1a1a" }}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={goosePortraitUrl} alt="AI goose styled like you" className="w-full h-full object-cover" />
              </div>
            </div>
          )}
        </motion.div>

        {/* Recording panel */}
        <motion.div
          initial={{ opacity: 0, x: 24, rotate: 2 }}
          animate={{ opacity: 1, x: 0, rotate: 1 }}
          transition={{ delay: 0.2, type: "spring", stiffness: 200 }}
          className="flex-1 rounded-2xl p-6 flex flex-col items-center gap-4"
          style={{ background: "#ccf5ff", border: "3px solid #1a1a1a", boxShadow: "6px 6px 0px #1a1a1a" }}
        >
          <h2 className="text-2xl font-bold text-dark">🎙️ Your Honk</h2>

          <div
            className="w-full text-center px-4 py-3 rounded-xl font-semibold text-sm leading-relaxed"
            style={{ background: "#ffe600", border: "3px solid #1a1a1a", boxShadow: "3px 3px 0 #1a1a1a" }}
          >
            &ldquo;Say something a goose would say.
            <br />Go on. <span className="text-xl">HONK.</span>
            <br />Tell us about yourself. In goose.&rdquo;
          </div>

          <motion.button
            onClick={toggleRecording}
            whileTap={{ scale: 0.88 }}
            animate={recording ? { scale: [1, 1.1, 1], rotate: [0, -5, 5, 0] } : { scale: 1 }}
            transition={recording ? { duration: 0.6, repeat: Infinity } : {}}
            className="w-20 h-20 rounded-full flex items-center justify-center cursor-pointer font-bold text-white text-2xl"
            style={recording ? {
              background: "#ff3838", border: "4px solid #1a1a1a", boxShadow: "5px 5px 0 #1a1a1a",
            } : {
              background: "#c04bff", border: "4px solid #1a1a1a", boxShadow: "5px 5px 0 #1a1a1a",
            }}
            disabled={processing || audioUploading}
          >
            {recording ? <MicOff size={30} /> : <Mic size={30} />}
          </motion.button>

          <AnimatePresence mode="wait">
            {recording && (
              <motion.div key="recording" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="flex flex-col items-center gap-1">
                <p className="font-bold text-sm" style={{ color: "#ff3838" }}>🔴 Recording your honk...</p>
                <p className={`text-xs font-mono font-semibold ${secondsLeft <= 5 ? "text-red-500" : "text-dark/60"}`}>
                  {secondsLeft}s remaining
                </p>
              </motion.div>
            )}
            {processing && (
              <motion.p key="processing" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                className="font-bold text-sm" style={{ color: "#ff6b00" }}>
                🪿 Goosifying your voice...
              </motion.p>
            )}
            {audioUploading && (
              <motion.p key="uploading" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                className="font-bold text-sm" style={{ color: "#ff6b00" }}>
                ⬆️ Uploading to pond...
              </motion.p>
            )}
            {audioUrl && !recording && !processing && !audioUploading && (
              <motion.div key="done" initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} className="flex flex-col items-center gap-2 w-full">
                <p className="text-sm font-bold" style={{ color: audioStorageUrl ? "#22a85a" : "#00a8cc" }}>
                  {audioStorageUrl ? "✅ Honk saved!" : "✅ Honk captured!"}
                </p>
                {/* eslint-disable-next-line jsx-a11y/media-has-caption */}
                <audio src={audioUrl} controls className="w-full min-w-70 h-10" />
                <button onClick={() => { setAudioUrl(null); setAudioStorageUrl(null); }} className="text-xs underline cursor-pointer text-dark/50">
                  Re-record
                </button>
              </motion.div>
            )}
          </AnimatePresence>

          {!audioUrl && !recording && !processing && (
            <p className="text-xs text-dark/50 text-center">Press the mic — up to 30 seconds of pure honk</p>
          )}
        </motion.div>
      </div>

      {/* Submit */}
      <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.45 }}>
        <GooseButton size="lg" onClick={handleSubmit} disabled={!canSubmit}>
          {saving ? "Saving... 🪿"
            : uploadsInProgress ? "Uploading... ⬆️"
            : goosePortraitLoading && portraitGateActive ? "Creating your goose…"
            : "Goose Me! 🪿"}
        </GooseButton>
      </motion.div>
    </main>
  );
}

export default function FormPage() {
  return (
    <Suspense>
      <FormContent />
    </Suspense>
  );
}
