"use client";

import { usePathname } from "next/navigation";
import MessagesSidebar from "@/components/MessagesSidebar";

export default function MessagesLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() ?? "";
  const isChatRoute = /^\/messages\/[^/]+$/.test(pathname);

  return (
    <main className="flex min-h-0 w-full flex-1 flex-col bg-bg sm:pt-[calc(var(--navbar-h)+var(--navbar-offset))]">
      <div className="flex min-h-0 flex-1 flex-col md:max-h-[calc(100dvh-var(--navbar-h)-var(--navbar-offset))] md:flex-row md:overflow-hidden">
        {/* Left: conversations — full screen on mobile at /messages; hidden on mobile when in a chat */}
        <div
          className={
            isChatRoute
              ? "hidden min-h-0 md:flex md:h-full md:shrink-0"
              : "flex min-h-0 flex-1 flex-col md:h-full md:max-h-none md:shrink-0"
          }
        >
          <MessagesSidebar />
        </div>

        {/* Right: empty state or active chat */}
        <section
          className={
            pathname === "/messages"
              ? "hidden min-h-0 min-w-0 flex-1 flex-col overflow-hidden md:flex"
              : "flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden"
          }
        >
          {children}
        </section>
      </div>
    </main>
  );
}
