"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { createClient } from "@/lib/supabase/client";
import type { User } from "@supabase/supabase-js";

export default function NavBar() {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [signingOut, setSigningOut] = useState(false);

  useEffect(() => {
    const supabase = createClient();

    supabase.auth.getUser().then(({ data }) => setUser(data.user));

    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
      if (session?.user) setSigningOut(false);
    });

    return () => listener.subscription.unsubscribe();
  }, []);

  const handleSignOut = async () => {
    setSigningOut(true);
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push("/login");
    router.refresh();
  };

  return (
    <nav
      className="w-full flex items-center justify-between px-5 py-3"
      style={{
        position: "fixed",
        top: 0,
        left: 0,
        right: 0,
        zIndex: 50,
        background: "transparent",
      }}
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
          MakeMeAGoose
        </span>
      </Link>

      {/* Right side */}
      <div className="flex items-center gap-3">
        {user ? (
          <>
            <span
              className="text-xs font-semibold hidden sm:block truncate max-w-[180px]"
              style={{ color: "rgba(26,26,26,0.5)" }}
            >
              {user.email}
            </span>
            <motion.button
              onClick={handleSignOut}
              disabled={signingOut}
              whileHover={{ scale: 1.06, rotate: -1 }}
              whileTap={{ scale: 0.94 }}
              className="text-xs font-bold px-4 py-2 rounded-xl cursor-pointer"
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
          </>
        ) : (
          <motion.div
            whileHover={{ scale: 1.06, rotate: -1 }}
            whileTap={{ scale: 0.94 }}
          >
            <Link
              href="/login"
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
