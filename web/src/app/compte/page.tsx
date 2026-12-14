import { Account } from "@/components/Account";
export const dynamic = "force-dynamic";
export default async function AccountPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const query = await searchParams;
  return (
    <Account
      initialTab={
        ["videos", "messages", "security", "notifications", "creator", "billing", "inbox"].includes(query.onglet || "")
          ? query.onglet
          : "profile"
      }
      billingVideo={/^[a-f0-9-]{36}$/i.test(query.video || '') ? query.video : undefined}
      billingCreator={/^[a-f0-9-]{36}$/i.test(query.creator || '') ? query.creator : undefined}
    />
  );
}
