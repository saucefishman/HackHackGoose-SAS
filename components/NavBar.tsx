"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, usePathname } from "next/navigation";
import { motion } from "framer-motion";
import { ChevronDown } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import type { User } from "@supabase/supabase-js";

export default function NavBar() {
  const router = useRouter();
  const pathname = usePathname();
  /** Desktop: messages uses a full-width bar under the nav (mobile already gets this via globals.css `.site-nav`). */
  const messagesBar = pathname?.startsWith("/messages") ?? false;
  const [user, setUser] = useState<User | null>(null);
  const [signingOut, setSigningOut] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const accountRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const supabase = createClient();

    supabase.auth.getUser().then(({ data }) => setUser(data.user));

    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
      if (session?.user) setSigningOut(false);
    });

    return () => listener.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!accountOpen) return;
    const onPointerDown = (e: PointerEvent) => {
      if (accountRef.current && !accountRef.current.contains(e.target as Node)) {
        setAccountOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setAccountOpen(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [accountOpen]);

  const handleSignOut = async () => {
    setSigningOut(true);
    setAccountOpen(false);
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push("/login");
    router.refresh();
  };

  return (
    <nav
      className={
        messagesBar
          ? "site-nav w-full flex items-center justify-between bg-bg px-5 md:border-b-[3px] md:border-dark"
          : "site-nav w-full flex items-center justify-between px-5"
      }
      style={{ zIndex: 50 }}
    >
      {/* Logo */}
      <Link
        href="/"
        className="flex items-center gap-2 no-underline px-3 py-1.5 rounded-2xl"
        style={{ background: "#ffe600", border: "2.5px solid #1a1a1a", boxShadow: "3px 3px 0 #1a1a1a" }}
      >
        <motion.span
          animate={{ rotate: [0, -10, 10, 0] }}
          transition={{ duration: 3, repeat: Infinity, delay: 1 }}
          className="text-xl"
        >
          🪿
        </motion.span>
        <span
          className="text-base leading-none"
          style={{
            fontFamily: "var(--font-lilita), Impact, sans-serif",
            color: "#1a1a1a",
          }}
        >
          Honk Me Maybe
        </span>
      </Link>

      {/* Right side */}
      <div className="flex items-center gap-3">
        {user ? (
          <div className="relative" ref={accountRef}>
            <motion.button
              type="button"
              onClick={() => setAccountOpen((o) => !o)}
              aria-expanded={accountOpen}
              aria-haspopup="menu"
              whileHover={{ scale: 1.06, rotate: -1 }}
              whileTap={{ scale: 0.94 }}
              className="text-xs font-bold px-4 py-2 rounded-xl cursor-pointer inline-flex items-center gap-1.5"
              style={{
                background: "#ffe600",
                border: "2.5px solid #1a1a1a",
                color: "#1a1a1a",
                boxShadow: "3px 3px 0 #1a1a1a",
              }}
            >
              Account
              <ChevronDown
                className="size-4 shrink-0 transition-transform"
                style={{ transform: accountOpen ? "rotate(180deg)" : undefined }}
                aria-hidden
              />
            </motion.button>
            {accountOpen ? (
              <div
                className="absolute right-0 top-full z-[60] mt-1.5 min-w-[220px] rounded-xl px-3 py-3 flex flex-col gap-3"
                role="menu"
                style={{
                  background: "#fffbee",
                  border: "2.5px solid #1a1a1a",
                  boxShadow: "4px 4px 0 #1a1a1a",
                }}
              >
                <span
                  className="text-xs font-semibold break-all leading-snug"
                  style={{ color: "rgba(26,26,26,0.65)" }}
                >
                  {user.email}
                </span>
                <motion.button
                  type="button"
                  role="menuitem"
                  onClick={() => { setAccountOpen(false); router.push("/profile"); }}
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                  className="text-xs font-bold px-4 py-2 rounded-xl cursor-pointer w-full"
                  style={{
                    background: "#c04bff",
                    border: "2px solid #1a1a1a",
                    color: "white",
                    boxShadow: "3px 3px 0 #1a1a1a",
                  }}
                >
                  My Profile 🪿
                </motion.button>
                <motion.button
                  type="button"
                  role="menuitem"
                  onClick={handleSignOut}
                  disabled={signingOut}
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                  className="text-xs font-bold px-4 py-2 rounded-xl cursor-pointer w-full"
                  style={{
                    background: "#ff1f7d",
                    border: "2px solid #ff1f7d",
                    color: "white",
                    boxShadow: "3px 3px 0 rgba(255,31,125,0.4)",
                    opacity: signingOut ? 0.6 : 1,
                  }}
                >
                  {signingOut ? "Leaving..." : "Sign Out"}
                </motion.button>
              </div>
            ) : null}
          </div>
        ) : (
          <motion.div
            whileHover={{ scale: 1.06, rotate: -1 }}
            whileTap={{ scale: 0.94 }}
          >
            <Link
              href="/login?mode=signin"
              className="text-xs font-bold px-4 py-2 rounded-xl no-underline"
              style={{
                background: "#ffe600",
                border: "2.5px solid #1a1a1a",
                color: "#1a1a1a",
                boxShadow: "3px 3px 0 #1a1a1a",
                display: "block",
              }}
            >
              Sign In 🚪
            </Link>
          </motion.div>
        )}
      </div>
    </nav>
  );
}
