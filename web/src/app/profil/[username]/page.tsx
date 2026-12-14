import { ProductShell } from "@/components/navigation/AppNavigation";
import { PublicProfile } from "@/components/profile/PublicProfile";
export const dynamic = "force-dynamic";
export default async function PublicProfilePage({
  params,
}: {
  params: Promise<{ username: string }>;
}) {
  const { username } = await params;
  return (
    <ProductShell active="profile">
      <main className="tala-profile-page">
        <PublicProfile key={username} username={username} />
      </main>
    </ProductShell>
  );
}
