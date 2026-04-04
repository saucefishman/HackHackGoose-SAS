"use client";

import { useState, useRef, useCallback, useEffect } from "react";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { Mic, MicOff, Camera, RotateCcw } from "lucide-react";
import GooseButton from "@/components/GooseButton";
import GooseSVG from "@/components/GooseSVG";

export default function FormPage() {
  const router = useRouter();

  const [photoDataUrl, setPhotoDataUrl] = useState<string | null>(null);
  const [cameraActive, setCameraActive] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const [recording, setRecording] = useState(false);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);

  useEffect(() => {
    if (cameraActive && videoRef.current && streamRef.current) {
      videoRef.current.srcObject = streamRef.current;
    }
  }, [cameraActive]);

  const startCamera = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true });
      streamRef.current = stream;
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
    setPhotoDataUrl(canvas.toDataURL("image/jpeg"));
    streamRef.current?.getTracks().forEach((t) => t.stop());
    setCameraActive(false);
  }, []);

  const retakePhoto = () => {
    setPhotoDataUrl(null);
    startCamera();
  };

  const toggleRecording = async () => {
    if (recording) {
      mediaRecorderRef.current?.stop();
      setRecording(false);
    } else {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        const mr = new MediaRecorder(stream);
        chunksRef.current = [];
        mr.ondataavailable = (e) => chunksRef.current.push(e.data);
        mr.onstop = () => {
          const blob = new Blob(chunksRef.current, { type: "audio/webm" });
          setAudioUrl(URL.createObjectURL(blob));
          stream.getTracks().forEach((t) => t.stop());
        };
        mediaRecorderRef.current = mr;
        mr.start();
        setRecording(true);
      } catch {
        alert("No mic access! How will we capture your honk?!");
      }
    }
  };

  const handleSubmit = () => {
    if (typeof window !== "undefined") {
      sessionStorage.setItem("goose_photo", photoDataUrl ?? "");
      sessionStorage.setItem("goose_audio", audioUrl ?? "");
    }
    router.push("/hatching");
  };

  return (
    <main
      className="min-h-screen flex flex-col items-center px-5 py-12 gap-10"
      style={{ background: "radial-gradient(ellipse at 50% 0%, #0f2418 0%, #080e0a 60%)" }}
    >
      {/* Page header */}
      <motion.div
        initial={{ opacity: 0, y: -16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6 }}
        className="text-center"
      >
        <p className="text-[10px] tracking-[0.45em] uppercase mb-3" style={{ color: "rgba(201,146,58,0.6)" }}>
          Specimen Collection
        </p>
        <h1
          className="font-display italic font-bold"
          style={{ fontFamily: "var(--font-playfair), Georgia, serif", fontSize: "2.2rem", color: "#c9923a" }}
        >
          Goose-ify Yourself
        </h1>
        <p className="mt-2 text-xs" style={{ color: "rgba(237,226,204,0.45)" }}>
          We require your likeness and your honk before proceeding.
        </p>
      </motion.div>

      {/* Top rule */}
      <div className="rule w-full max-w-2xl" />

      {/* Two panels */}
      <div className="w-full max-w-2xl flex flex-col md:flex-row gap-5">

        {/* Photo panel */}
        <motion.div
          initial={{ opacity: 0, x: -20 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ delay: 0.15, duration: 0.6 }}
          className="flex-1 relative flex flex-col gap-5 p-6"
          style={{
            background: "var(--surface)",
            border: "1px solid rgba(201,146,58,0.25)",
          }}
        >
          {/* Corner brackets */}
          <div className="absolute top-2.5 left-2.5 w-3 h-3" style={{ borderTop: "1px solid rgba(201,146,58,0.4)", borderLeft: "1px solid rgba(201,146,58,0.4)" }} />
          <div className="absolute bottom-2.5 right-2.5 w-3 h-3" style={{ borderBottom: "1px solid rgba(201,146,58,0.4)", borderRight: "1px solid rgba(201,146,58,0.4)" }} />

          <div>
            <p className="text-[10px] tracking-[0.4em] uppercase" style={{ color: "rgba(201,146,58,0.65)" }}>
              Plate I
            </p>
            <h2 className="font-display font-semibold text-lg mt-0.5" style={{ fontFamily: "var(--font-playfair), Georgia, serif", color: "#ede2cc" }}>
              Your Goose Face
            </h2>
          </div>

          {/* Photo preview */}
          <div
            className="w-full aspect-square overflow-hidden flex items-center justify-center relative"
            style={{ border: "1px solid rgba(201,146,58,0.2)", background: "var(--bg)" }}
          >
            {photoDataUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={photoDataUrl} alt="Your goose face" className="w-full h-full object-cover" />
            ) : cameraActive ? (
              // eslint-disable-next-line jsx-a11y/media-has-caption
              <video ref={videoRef} autoPlay playsInline className="w-full h-full object-cover" />
            ) : (
              <div className="flex flex-col items-center gap-3 opacity-40">
                <GooseSVG size={70} bodyColor="#ede2cc" beakColor="#c9923a" />
                <span className="text-xs tracking-widest" style={{ color: "rgba(237,226,204,0.6)" }}>awaiting specimen</span>
              </div>
            )}
          </div>

          {/* Camera controls */}
          <div className="flex justify-center">
            {!photoDataUrl ? (
              cameraActive ? (
                <GooseButton onClick={takePhoto} size="md">
                  <Camera size={15} className="inline mr-2" />
                  Snap
                </GooseButton>
              ) : (
                <GooseButton onClick={startCamera} size="md">
                  <Camera size={15} className="inline mr-2" />
                  Open Camera
                </GooseButton>
              )
            ) : (
              <GooseButton onClick={retakePhoto} variant="ghost" size="md">
                <RotateCcw size={14} className="inline mr-2" />
                Retake
              </GooseButton>
            )}
          </div>

          {photoDataUrl && (
            <p className="text-xs text-center tracking-widest" style={{ color: "#c9923a" }}>
              ✓ Specimen captured
            </p>
          )}
        </motion.div>

        {/* Recording panel */}
        <motion.div
          initial={{ opacity: 0, x: 20 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ delay: 0.25, duration: 0.6 }}
          className="flex-1 relative flex flex-col gap-5 p-6"
          style={{
            background: "var(--surface)",
            border: "1px solid rgba(201,146,58,0.25)",
          }}
        >
          {/* Corner brackets */}
          <div className="absolute top-2.5 left-2.5 w-3 h-3" style={{ borderTop: "1px solid rgba(201,146,58,0.4)", borderLeft: "1px solid rgba(201,146,58,0.4)" }} />
          <div className="absolute bottom-2.5 right-2.5 w-3 h-3" style={{ borderBottom: "1px solid rgba(201,146,58,0.4)", borderRight: "1px solid rgba(201,146,58,0.4)" }} />

          <div>
            <p className="text-[10px] tracking-[0.4em] uppercase" style={{ color: "rgba(201,146,58,0.65)" }}>
              Plate II
            </p>
            <h2 className="font-display font-semibold text-lg mt-0.5" style={{ fontFamily: "var(--font-playfair), Georgia, serif", color: "#ede2cc" }}>
              Your Honk
            </h2>
          </div>

          {/* Prompt card */}
          <div
            className="p-4 text-sm leading-relaxed"
            style={{ background: "rgba(201,146,58,0.06)", border: "1px solid rgba(201,146,58,0.2)", color: "rgba(237,226,204,0.7)" }}
          >
            <span className="italic" style={{ fontFamily: "var(--font-playfair), Georgia, serif", color: "#dfa84d" }}>
              &ldquo;Say something a goose would say.
            </span>
            <br />
            <span className="italic" style={{ fontFamily: "var(--font-playfair), Georgia, serif", color: "#dfa84d" }}>
              Go on. <strong>HONK.</strong>&rdquo;
            </span>
          </div>

          {/* Mic */}
          <div className="flex flex-col items-center gap-4 flex-1 justify-center">
            <motion.button
              onClick={toggleRecording}
              whileTap={{ scale: 0.9 }}
              animate={recording ? { scale: [1, 1.06, 1] } : { scale: 1 }}
              transition={recording ? { duration: 1, repeat: Infinity } : {}}
              className="w-16 h-16 rounded-full flex items-center justify-center cursor-pointer transition-all"
              style={recording ? {
                background: "rgba(168, 74, 40, 0.2)",
                border: "1px solid rgba(168, 74, 40, 0.7)",
                color: "#e07a55",
                boxShadow: "0 0 20px rgba(168,74,40,0.25)",
              } : {
                background: "rgba(201, 146, 58, 0.1)",
                border: "1px solid rgba(201,146,58,0.5)",
                color: "#c9923a",
              }}
            >
              {recording ? <MicOff size={22} /> : <Mic size={22} />}
            </motion.button>

            <AnimatePresence mode="wait">
              {recording && (
                <motion.p
                  key="rec"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="text-xs tracking-widest"
                  style={{ color: "#e07a55" }}
                >
                  ● recording
                </motion.p>
              )}
              {audioUrl && !recording && (
                <motion.div
                  key="done"
                  initial={{ opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="flex flex-col items-center gap-2 w-full"
                >
                  <p className="text-xs tracking-widest" style={{ color: "#c9923a" }}>✓ Honk captured</p>
                  {/* eslint-disable-next-line jsx-a11y/media-has-caption */}
                  <audio src={audioUrl} controls className="w-full h-10" />
                  <button
                    onClick={() => setAudioUrl(null)}
                    className="text-xs tracking-widest underline cursor-pointer"
                    style={{ color: "rgba(237,226,204,0.35)" }}
                  >
                    re-record
                  </button>
                </motion.div>
              )}
            </AnimatePresence>

            {!audioUrl && !recording && (
              <p className="text-xs text-center" style={{ color: "rgba(237,226,204,0.3)" }}>
                press to record your honk
              </p>
            )}
          </div>
        </motion.div>
      </div>

      {/* Bottom rule */}
      <div className="rule w-full max-w-2xl" />

      {/* Submit */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.45 }}
      >
        <GooseButton size="lg" onClick={handleSubmit}>
          Goose Me
        </GooseButton>
      </motion.div>
    </main>
  );
}
