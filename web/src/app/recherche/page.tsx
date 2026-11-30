import { ProductShell } from "@/components/navigation/AppNavigation";
import Link from "next/link";
import { WebSearch } from "@/components/Space";
import { ActiveChallenges } from "@/components/creation/Challenges";

export const dynamic = "force-dynamic";

export default function SearchPage() {
  return (
    <ProductShell active="search"><main className="workspace-main">
      <p>
        <Link className="back-link" href="/">← Accueil</Link>
      </p>
      <WebSearch />
      <ActiveChallenges />
    </main></ProductShell>
  );
}
