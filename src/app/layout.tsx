import "./globals.css";
export const metadata = { title: "Boikawtha — explain it back", description: "Voice-first reading coach with smart mid-sentence barge-in, powered by Sarvam AI." };
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="en"><body>{children}</body></html>;
}
