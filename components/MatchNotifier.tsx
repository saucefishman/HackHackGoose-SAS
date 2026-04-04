"use client";

import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { createClient } from "@/lib/supabase/client";

interface Toast {
  id: string;
  matcherName: string | null;
}

export default function MatchNotifier() {
  const [toasts, setToasts] = useState<Toast[]>([]);

  useEffect(() => {
    const supabase = createClient();

    const setup = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) { console.log("[MatchNotifier] no user, skipping"); return null; }

      console.log("[MatchNotifier] subscribing for user", user.id);

      const channel = supabase
        .channel(`likes-for-${user.id}`)
        .on(
          "postgres_changes",
          {
            event: "INSERT",
            schema: "public",
            table: "likes",
            filter: `liked_id=eq.${user.id}`,
          },
          async (payload) => {
            console.log("[MatchNotifier] got like payload", payload);

            const { data } = await supabase
              .from("profiles")
              .select("name")
              .eq("user_id", payload.new.liker_id)
              .single();

            const id = crypto.randomUUID();
            setToasts((prev) => [...prev, { id, matcherName: data?.name ?? null }]);
            setTimeout(() => {
              setToasts((prev) => prev.filter((t) => t.id !== id));
            }, 4000);
          }
        )
        .subscribe((status) => {
          console.log("[MatchNotifier] channel status:", status);
        });

      return channel;
    };

    let channelRef: Awaited<ReturnType<typeof setup>> = null;
    setup().then((ch) => { channelRef = ch; });

    return () => {
      channelRef?.unsubscribe();
    };
  }, []);

  return (
    <div className="fixed top-4 right-4 z-50 flex flex-col gap-2 pointer-events-none">
      <AnimatePresence>
        {toasts.map((toast) => (
          <motion.div
            key={toast.id}
            initial={{ opacity: 0, x: 60, scale: 0.9 }}
            animate={{ opacity: 1, x: 0, scale: 1 }}
            exit={{ opacity: 0, x: 60, scale: 0.9 }}
            transition={{ type: "spring", stiffness: 300, damping: 22 }}
            className="px-4 py-3 rounded-2xl font-bold text-dark text-sm pointer-events-auto"
            style={{
              background: "#8aff3c",
              border: "3px solid #1a1a1a",
              boxShadow: "4px 4px 0 #1a1a1a",
              maxWidth: "240px",
            }}
          >
            🪿 {toast.matcherName ? `${toast.matcherName} honked at you!` : "A goose honked at you!"}
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}
