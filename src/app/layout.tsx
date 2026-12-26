/**
 * [INPUT]: depends on Instrument_Sans, Newsreader, and IBM_Plex_Mono from next/font/google and globals.css
 * [OUTPUT]: exports metadata, viewport, and RootLayout applying editorial serif display, neo-grotesk body, and code mono variables
 * [POS]: root document shell in src/app defining Boikawtha's literary typography system
 * [PROTOCOL]: Update this header on change, then check GEMINI.md
 */
import type { Metadata, Viewport } from "next";
import { IBM_Plex_Mono, Instrument_Sans, Newsreader } from "next/font/google";
import "./globals.css";

const instrumentSans = Instrument_Sans({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-instrument-sans",
});

const newsreader = Newsreader({
  subsets: ["latin"],
  style: ["normal", "italic"],
  display: "swap",
  variable: "--font-newsreader",
});

const ibmPlexMono = IBM_Plex_Mono({
  subsets: ["latin"],
  weight: ["400", "500"],
  display: "swap",
  variable: "--font-ibm-plex-mono",
});

export const metadata: Metadata = {
  title: "Boikawtha: Explain a chapter aloud",
  description:
    "Voice-first reading coach powered by Sarvam AI. Explain any book chapter aloud and get interrupted only when your explanation turns vague or inaccurate.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  colorScheme: "dark light",
  themeColor: "#000000",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${instrumentSans.variable} ${newsreader.variable} ${ibmPlexMono.variable}`}
      data-scroll-behavior="smooth"
    >
      <body>{children}</body>
    </html>
  );
}
