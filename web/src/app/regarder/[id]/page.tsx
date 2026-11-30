import { ProductShell } from "@/components/navigation/AppNavigation";
import { VideoBackLink } from "@/components/navigation/VideoNavigation";
import { Icon } from "@/components/Icon";
import { Brand } from "@/components/Brand";
import Link from "next/link";
import { WatchVideo } from "@/components/WatchVideo";
export const dynamic = "force-dynamic";
export default async function Watch({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return (
    <ProductShell active="" immersive><main className="watch-page">
      <header>
        <span className="watch-section-label"><Icon name="play" size={16} />Lecture</span>
        <Link className="brand watch-mobile-brand" href="/" aria-label="TALA — Accueil">
          <Brand />
        </Link>
        <nav aria-label="Navigation vidéo"><VideoBackLink id={id} /><Link href="/compte">Mon espace</Link></nav>
      </header>
      <WatchVideo id={id} />
    </main></ProductShell>
  );
}
