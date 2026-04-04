"use client";

import { useState, useRef, useCallback, useEffect } from "react";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { Mic, MicOff, Camera, RotateCcw } from "lucide-react";
import GooseButton from "@/components/GooseButton";
import GooseSVG from "@/components/GooseSVG";
import { goosifyAudio } from "@/lib/gooseAudio";

const MAX_RECORDING_SECONDS = 30;

export default function FormPage() {
  const router = useRouter();

  // Photo state
  const [photoDataUrl, setPhotoDataUrl] = useState<string | null>(null);
  const [cameraActive, setCameraActive] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  // Recording state
  const [recording, setRecording] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [secondsLeft, setSecondsLeft] = useState(MAX_RECORDING_SECONDS);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Auto-stop when timer hits 0
  useEffect(() => {
    if (recording && secondsLeft <= 0) {
      mediaRecorderRef.current?.stop();
      setRecording(false);
    }
  }, [recording, secondsLeft]);

  // Clean up timer on unmount
  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, []);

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

  const stopRecording = useCallback(() => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    mediaRecorderRef.current?.stop();
    setRecording(false);
  }, []);

  const toggleRecording = async () => {
    if (recording) {
      stopRecording();
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mr = new MediaRecorder(stream);
      chunksRef.current = [];

      mr.ondataavailable = (e) => chunksRef.current.push(e.data);

      mr.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        if (timerRef.current) {
          clearInterval(timerRef.current);
          timerRef.current = null;
        }

        const rawBlob = new Blob(chunksRef.current, { type: "audio/webm" });
        setProcessing(true);
        try {
          const gooseBlob = await goosifyAudio(rawBlob);
          setAudioUrl(URL.createObjectURL(gooseBlob));
        } catch (err) {
          console.error("Goosification failed:", err);
          // fall back to raw audio so the user isn't left with nothing
          setAudioUrl(URL.createObjectURL(rawBlob));
        } finally {
          setProcessing(false);
        }
      };

      mediaRecorderRef.current = mr;
      mr.start();
      setRecording(true);
      setSecondsLeft(MAX_RECORDING_SECONDS);

      // Countdown timer
      timerRef.current = setInterval(() => {
        setSecondsLeft((s) => {
          if (s <= 1) {
            if (timerRef.current) clearInterval(timerRef.current);
            return 0;
          }
          return s - 1;
        });
      }, 1000);
    } catch {
      alert("No mic access! How will we capture your honk?!");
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
    <main className="min-h-screen bg-gradient-to-b from-goose-blue/30 to-goose-green/20 flex flex-col items-center px-6 py-10 gap-8">
      <motion.div
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        className="text-center"
      >
        <h1 className="text-4xl font-bold text-goose-dark">
          Let&apos;s Goose-ify You 🪿
        </h1>
        <p className="text-goose-dark/70 mt-1">We need a few things before we can unleash your inner goose.</p>
      </motion.div>

      <div className="w-full max-w-2xl flex flex-col md:flex-row gap-6">
        {/* Photo section */}
        <motion.div
          initial={{ opacity: 0, x: -20 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ delay: 0.1 }}
          className="flex-1 bg-goose-white border-2 border-goose-dark rounded-2xl shadow-[4px_4px_0px_#2c2c1e] p-6 flex flex-col items-center gap-4"
        >
          <h2 className="text-xl font-bold text-goose-dark">📸 Your Goose Face</h2>

          <div className="w-full aspect-square border-4 border-dashed border-goose-yellow rounded-2xl overflow-hidden flex items-center justify-center bg-goose-blue/10 relative">
            {photoDataUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={photoDataUrl} alt="Your goose face" className="w-full h-full object-cover" />
            ) : cameraActive ? (
              // eslint-disable-next-line jsx-a11y/media-has-caption
              <video ref={videoRef} autoPlay playsInline className="w-full h-full object-cover" />
            ) : (
              <div className="flex flex-col items-center gap-2 text-goose-dark/50">
                <GooseSVG size={70} />
                <span className="text-sm">No face captured yet</span>
              </div>
            )}
          </div>

          {!photoDataUrl ? (
            cameraActive ? (
              <GooseButton onClick={takePhoto} size="md">
                <Camera size={18} className="inline mr-2" />
                Snap! 📸
              </GooseButton>
            ) : (
              <GooseButton onClick={startCamera} size="md">
                <Camera size={18} className="inline mr-2" />
                Take Photo
              </GooseButton>
            )
          ) : (
            <GooseButton onClick={retakePhoto} variant="secondary" size="md">
              <RotateCcw size={16} className="inline mr-2" />
              Retake
            </GooseButton>
          )}

          {photoDataUrl && (
            <p className="text-xs text-goose-green font-semibold">✓ Looking very goose-like!</p>
          )}
        </motion.div>

        {/* Recording section */}
        <motion.div
          initial={{ opacity: 0, x: 20 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ delay: 0.2 }}
          className="flex-1 bg-goose-white border-2 border-goose-dark rounded-2xl shadow-[4px_4px_0px_#2c2c1e] p-6 flex flex-col items-center gap-4"
        >
          <h2 className="text-xl font-bold text-goose-dark">🎙️ Your Honk</h2>

          <div className="text-center bg-goose-yellow/30 border-2 border-goose-yellow rounded-xl p-4">
            <p className="text-goose-dark font-medium text-sm leading-relaxed">
              &ldquo;Say something a goose would say.<br />
              Go on. <strong>HONK.</strong><br />
              Tell us about yourself. In goose.&rdquo;
            </p>
          </div>

          {/* Mic button */}
          <motion.button
            onClick={toggleRecording}
            disabled={processing}
            whileTap={{ scale: 0.9 }}
            animate={recording ? { scale: [1, 1.08, 1] } : { scale: 1 }}
            transition={recording ? { duration: 0.8, repeat: Infinity } : {}}
            className={`w-20 h-20 rounded-full border-4 flex items-center justify-center cursor-pointer transition-colors disabled:opacity-50 disabled:cursor-not-allowed ${
              recording
                ? "bg-red-500 border-red-700 text-white shadow-[0_0_20px_rgba(239,68,68,0.5)]"
                : "bg-goose-yellow border-goose-dark text-goose-dark hover:bg-goose-orange hover:text-white"
            }`}
          >
            {recording ? <MicOff size={28} /> : <Mic size={28} />}
          </motion.button>

          <AnimatePresence mode="wait">
            {recording && (
              <motion.div
                key="recording"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="flex flex-col items-center gap-1"
              >
                <p className="text-red-500 font-bold text-sm">
                  🔴 Recording your honk...
                </p>
                <p className={`text-xs font-mono font-semibold ${secondsLeft <= 5 ? "text-red-500" : "text-goose-dark/60"}`}>
                  {secondsLeft}s remaining
                </p>
              </motion.div>
            )}

            {processing && (
              <motion.p
                key="processing"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="text-goose-orange font-bold text-sm"
              >
                🪿 Goosifying your voice...
              </motion.p>
            )}

            {audioUrl && !recording && !processing && (
              <motion.div
                key="done"
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                className="flex flex-col items-center gap-2"
              >
                <p className="text-xs text-goose-green font-semibold">✓ Honk captured & goosified!</p>
                {/* eslint-disable-next-line jsx-a11y/media-has-caption */}
                <audio src={audioUrl} controls className="w-full min-w-[300px] h-12" />
                <button
                  onClick={() => setAudioUrl(null)}
                  className="text-xs text-goose-dark/50 underline cursor-pointer"
                >
                  Re-record
                </button>
              </motion.div>
            )}
          </AnimatePresence>

          {!audioUrl && !recording && !processing && (
            <p className="text-xs text-goose-dark/50 text-center">
              Press the mic — up to 30 seconds of pure honk
            </p>
          )}
        </motion.div>
      </div>

      {/* Submit */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.4 }}
      >
        <GooseButton size="lg" onClick={handleSubmit}>
          Goose Me! 🪿
        </GooseButton>
      </motion.div>
    </main>
  );
}
