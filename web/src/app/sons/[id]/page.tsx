import Link from "next/link";
import { ProductShell } from "@/components/navigation/AppNavigation";
import { OriginalSound } from "@/components/feed/OriginalSound";

export default async function SoundPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <ProductShell active="search"><main className="workspace-main">
    <p><Link className="back-link" href="/">← Accueil</Link></p>
    <OriginalSound id={id} />
  </main></ProductShell>;
}
