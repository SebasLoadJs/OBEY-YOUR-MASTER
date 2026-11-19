import { MusicStudioApp } from "@/components/studio/MusicStudioApp";

export default async function GuildMusicPage({
  params,
}: {
  params: Promise<{ guildId: string }>;
}) {
  const { guildId } = await params;
  return <MusicStudioApp guildId={guildId} />;
}
