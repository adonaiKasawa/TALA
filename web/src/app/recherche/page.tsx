import { ProductShell } from "@/components/navigation/AppNavigation";
import { WebSearch } from "@/components/search/WebSearch";
export const dynamic = "force-dynamic";
export default function SearchPage() {
  return (
    <ProductShell active="search">
      <main className="workspace-main">
        <WebSearch />
      </main>
    </ProductShell>
  );
}
