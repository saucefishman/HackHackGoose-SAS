"use client";

import { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { motion } from "framer-motion";
import GooseSVG from "@/components/GooseSVG";
import GooseButton from "@/components/GooseButton";
import { createClient } from "@/lib/supabase/client";

function ProfileBackLink({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex w-full items-center gap-2 rounded-xl px-3 py-2.5 text-left text-sm font-bold transition-colors hover:bg-white/35 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
      style={{ color: "rgba(255,255,255,0.95)" }}
    >
      <span className="text-lg leading-none" aria-hidden>
        ←
      </span>
      <span>Back to profile</span>
    </button>
  );
}

interface ConversationRow {
  user_id: string;
  name: string | null;
  goose_img: string | null;
  /** Has at least one voice message; false = mutual match, no thread yet */
  hasMessages: boolean;
}

/** Mutual likes: same rules as matches / flock (both swiped like). */
async function loadMutualMatchIds(supabase: ReturnType<typeof createClient>, myId: string): Promise<string[]> {
  const { data: iLiked } = await supabase
    .from("swipes")
    .select("swiped_id")
    .eq("swiper_id", myId)
    .eq("direction", "like");

  const iLikedIds = (iLiked ?? []).map((r) => r.swiped_id as string);
  if (iLikedIds.length === 0) return [];

  const { data: likedMe } = await supabase
    .from("swipes")
    .select("swiper_id")
    .in("swiper_id", iLikedIds)
    .eq("swiped_id", myId)
    .eq("direction", "like");

  return (likedMe ?? []).map((r) => r.swiper_id as string);
}

async function loadConversations(myId: string): Promise<ConversationRow[]> {
  const supabase = createClient();

  const [mutualIds, msgResult] = await Promise.all([
    loadMutualMatchIds(supabase, myId),
    supabase
      .from("messages")
      .select("sender_id, recipient_id, created_at")
      .or(`sender_id.eq.${myId},recipient_id.eq.${myId}`)
      .order("created_at", { ascending: false }),
  ]);

  if (msgResult.error) {
    console.error("[messages sidebar]", msgResult.error);
  }

  const msgRows = msgResult.data ?? [];
  const messagePeerOrder: string[] = [];
  const seenMsg = new Set<string>();
  for (const m of msgRows) {
    const peer = m.sender_id === myId ? m.recipient_id : m.sender_id;
    if (seenMsg.has(peer)) continue;
    seenMsg.add(peer);
    messagePeerOrder.push(peer);
  }

  const mutualSet = new Set(mutualIds);
  const finalIds: string[] = [];
  const seen = new Set<string>();

  for (const id of messagePeerOrder) {
    if (!mutualSet.has(id)) continue;
    if (seen.has(id)) continue;
    seen.add(id);
    finalIds.push(id);
  }
  for (const id of mutualIds) {
    if (seen.has(id)) continue;
    seen.add(id);
    finalIds.push(id);
  }

  if (finalIds.length === 0) return [];

  const peersWithMessages = new Set(messagePeerOrder);

  const { data: profiles } = await supabase
    .from("profiles")
    .select("user_id, name, goose_img")
    .in("user_id", finalIds);

  const byId = new Map((profiles ?? []).map((p) => [p.user_id as string, p]));
  return finalIds.map((id) => {
    const p = byId.get(id);
    return {
      user_id: id,
      name: p?.name ?? null,
      goose_img: p?.goose_img ?? null,
      hasMessages: peersWithMessages.has(id),
    };
  });
}

export default function MessagesSidebar() {
  const router = useRouter();
  const pathname = usePathname();
  const [rows, setRows] = useState<ConversationRow[]>([]);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async (uid: string) => {
    setRows(await loadConversations(uid));
  }, []);

  useEffect(() => {
    const supabase = createClient();
    let channel: ReturnType<typeof supabase.channel> | null = null;
    let cancelled = false;

    async function init() {
      const { data: { user } } = await supabase.auth.getUser();
      if (cancelled || !user) {
        if (!user) router.push("/login");
        setLoading(false);
        return;
      }
      await refresh(user.id);
      if (cancelled) return;
      setLoading(false);

      channel = supabase.channel(`messages-sidebar-${user.id}-${Date.now()}`);
      channel
        .on(
          "postgres_changes",
          { event: "INSERT", schema: "public", table: "messages" },
          (payload) => {
            const row = payload.new as { sender_id: string; recipient_id: string };
            if (row.sender_id !== user.id && row.recipient_id !== user.id) return;
            void refresh(user.id);
          },
        )
        .on(
          "postgres_changes",
          { event: "INSERT", schema: "public", table: "swipes" },
          (payload) => {
            const row = payload.new as { swiper_id: string; swiped_id: string; direction: string };
            if (row.direction !== "like") return;
            if (row.swiper_id !== user.id && row.swiped_id !== user.id) return;
            void refresh(user.id);
          },
        )
        .subscribe();
    }

    void init();

    return () => {
      cancelled = true;
      if (channel) supabase.removeChannel(channel);
    };
  }, [router, refresh]);

  return (
    <aside className="flex h-full min-h-0 min-w-0 w-full flex-1 flex-col border-b-[3px] border-[#1a1a1a] bg-[#fffbee] md:w-80 md:max-w-[20rem] md:flex-none md:border-b-0 md:border-r-[3px]">
      <div
        className="shrink-0 px-4 pb-3 pt-4"
        style={{ background: "#c04bff", borderBottom: "3px solid #1a1a1a" }}
      >
        <h2
          className="text-center text-2xl text-white md:text-left md:text-3xl"
          style={{ fontFamily: "var(--font-lilita), Impact, sans-serif", WebkitTextStroke: "1px #1a1a1a" }}
        >
          Honk Inbox 🪿
        </h2>
        <p className="mt-0.5 text-center text-sm font-semibold text-white/85 md:text-left">
          {loading ? "…" : `${rows.length} conversation${rows.length === 1 ? "" : "s"}`}
        </p>
        <div className="mt-3 border-t border-white/25 pt-3">
          <ProfileBackLink onClick={() => router.push("/profile")} />
        </div>
      </div>

      {/* Space below “Back to profile” (matches --navbar-offset), in the cream area before the list */}
      <div className="min-h-0 flex-1 overflow-y-auto px-2.5 pb-2.5 pt-[var(--navbar-offset)] md:px-3 md:pb-3">
        {loading ? (
          <p className="py-8 text-center font-semibold text-dark/50">Loading…</p>
        ) : rows.length === 0 ? (
          <div className="flex flex-col items-center gap-3 py-8 text-center">
            <span className="text-5xl">🪿</span>
            <p className="text-sm font-bold" style={{ color: "#ff1f7d" }}>
              No honks yet.
            </p>
            <p className="text-xs font-semibold text-dark/55">Start a chat from your matches.</p>
            <GooseButton size="sm" onClick={() => router.push("/matches")}>
              Find Your Flock →
            </GooseButton>
          </div>
        ) : (
          <ul className="flex flex-col gap-1.5">
            {rows.map((c, i) => {
              const active = pathname === `/messages/${c.user_id}`;
              return (
                <li key={c.user_id}>
                  <Link href={`/messages/${c.user_id}`} className="block">
                    <motion.div
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: i * 0.03 }}
                      className="flex cursor-pointer items-center gap-2.5 rounded-xl px-2 py-2 transition-colors md:gap-3 md:rounded-2xl md:px-2.5 md:py-2.5"
                      style={{
                        background: active ? "#ffe600" : "white",
                        border: "2px solid #1a1a1a",
                        boxShadow: active ? "3px 3px 0 #1a1a1a" : "2px 2px 0 rgba(26,26,26,0.12)",
                      }}
                    >
                      <div
                        className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-lg md:h-12 md:w-12 md:rounded-xl"
                        style={{ border: "2px solid #1a1a1a", background: "#ccf5ff" }}
                      >
                        {c.goose_img ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={c.goose_img} alt="" className="h-full w-full object-cover" />
                        ) : (
                          <GooseSVG size={28} />
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-bold text-dark md:text-base">{c.name ?? "Unnamed Goose"}</p>
                        <p className="text-[11px] font-semibold text-dark/40 md:text-xs">
                          {c.hasMessages ? "Voice chat" : "Match · say hi"}
                        </p>
                      </div>
                    </motion.div>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </aside>
  );
}
