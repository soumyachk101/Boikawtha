/**
 * [INPUT]: depends on DashboardClient from @/components/DashboardClient and Next.js searchParams
 * [OUTPUT]: exports DashboardPage route handler supporting ?chapter= and ?view= deep links
 * [POS]: app dashboard route (/dashboard) rendering the obsidian multi-view coaching workspace
 * [PROTOCOL]: Update this header on change, then check GEMINI.md
 */
import { DashboardClient } from "@/components/DashboardClient";

export const metadata = {
  title: "Studio | Boikawtha",
  description:
    "Obsidian coaching dashboard for live voice practice, custom chapters, Sarvam's new TTS model voices, and saved Feynman score history.",
};

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ chapter?: string; view?: string }>;
}) {
  const params = await searchParams;
  return <DashboardClient initialChapterId={params.chapter} initialView={params.view} />;
}
