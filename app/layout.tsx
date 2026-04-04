import type { Metadata } from "next";
import { Fredoka, Lilita_One } from "next/font/google";
import NavBar from "@/components/NavBar";
import MatchNotifier from "@/components/MatchNotifier";
import MessageNotifier from "@/components/MessageNotifier";
import "./globals.css";

const fredoka = Fredoka({
  variable: "--font-fredoka",
  subsets: ["latin"],
  weight: ["300", "400", "500", "600", "700"],
});

const lilita = Lilita_One({
  variable: "--font-lilita",
  subsets: ["latin"],
  weight: ["400"],
});

export const metadata: Metadata = {
  title: "Honk Me... Maybe?",
  description: "Find your flock. One honk at a time.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${fredoka.variable} ${lilita.variable} h-full`}>
      <body className="min-h-full flex flex-col">
        <NavBar />
        <MatchNotifier />
        <MessageNotifier />
        {children}
      </body>
    </html>
  );
}
