"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { createClient } from "@/lib/supabase/client";

interface Toast {
  id: string;
  senderName: string | null;
}

function tryBrowserNotification(senderName: string | null, messageId: string) {
  if (typeof window === "undefined" || !("Notification" in window)) return false;
  if (Notification.permission !== "granted") return false;
  try {
    const body = senderName
      ? `${senderName} sent you a voice message`
      : "You have a new voice message";
    new Notification("New honk 🪿", {
      body,
      tag: `goose-msg-${messageId}`,
    });
    return true;
  } catch {
    return false;
  }
}

export default function MessageNotifier() {
  const pathname = usePathname();
  const pathnameRef = useRef(pathname);
  pathnameRef.current = pathname;

  const [toasts, setToasts] = useState<Toast[]>([]);

  useEffect(() => {
    const supabase = createClient();
    let channel: ReturnType<typeof supabase.channel> | null = null;
    let cancelled = false;

    async function init() {
      const { data: { user } } = await supabase.auth.getUser();
      if (cancelled || !user) return;

      if (typeof window !== "undefined" && "Notification" in window && Notification.permission === "default") {
        void Notification.requestPermission();
      }

      channel = supabase
        .channel(`incoming-messages-${user.id}`)
        .on(
          "postgres_changes",
          { event: "INSERT", schema: "public", table: "messages" },
          async (payload) => {
            const row = payload.new as { sender_id: string; recipient_id: string; id: string };
            if (row.recipient_id !== user.id) return;
            if (row.sender_id === user.id) return;

            if (pathnameRef.current === `/messages/${row.sender_id}`) return;

            const { data: profile } = await supabase
              .from("profiles")
              .select("name")
              .eq("user_id", row.sender_id)
              .single();

            const name = profile?.name ?? null;

            void tryBrowserNotification(name, row.id);

            const toastId = crypto.randomUUID();
            setToasts((prev) => [...prev, { id: toastId, senderName: name }]);
            window.setTimeout(() => {
              setToasts((prev) => prev.filter((t) => t.id !== toastId));
            }, 5000);
          },
        )
        .subscribe((status) => {
          if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
            console.warn("[MessageNotifier] realtime status:", status);
          }
        });
    }

    void init();

    return () => {
      cancelled = true;
      if (channel) supabase.removeChannel(channel);
    };
  }, []);

  return (
    <div
      className="pointer-events-none fixed bottom-6 right-4 z-[60] flex max-w-[min(260px,calc(100vw-2rem))] flex-col gap-2"
      style={{ bottom: "max(1.5rem, env(safe-area-inset-bottom))" }}
    >
      <AnimatePresence>
        {toasts.map((toast) => (
          <motion.div
            key={toast.id}
            initial={{ opacity: 0, y: 16, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 16, scale: 0.96 }}
            transition={{ type: "spring", stiffness: 300, damping: 22 }}
            className="pointer-events-auto rounded-2xl border-[3px] border-dark px-4 py-3 text-sm font-bold text-white"
            style={{
              background: "#c04bff",
              boxShadow: "4px 4px 0 #1a1a1a",
            }}
          >
            🪿{" "}
            {toast.senderName
              ? `${toast.senderName} sent you a honk!`
              : "Someone sent you a honk!"}
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}
