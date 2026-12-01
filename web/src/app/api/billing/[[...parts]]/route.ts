import { NextRequest } from "next/server";
import { json, readBody, sessionRequest, upstream } from "@/lib/http";
const uuid = "[a-fA-F0-9-]{36}";
const routes: Record<string, RegExp[]> = {
  GET: [/^me$/, /^finance$/, new RegExp(`^videos/${uuid}$`)],
  PUT: [new RegExp(`^videos/${uuid}$`)],
  POST: [
    /^payments$/,
    /^destinations$/,
    /^withdrawals\/quote$/,
    new RegExp(`^finance/operations/${uuid}/reconcile$`),
    new RegExp(`^payments/${uuid}/(check|dispute)$`),
    new RegExp(`^withdrawals/${uuid}/(request|cancel)$`),
    new RegExp(`^finance/destinations/${uuid}/verify$`),
    new RegExp(`^finance/withdrawals/${uuid}/approve$`),
    new RegExp(`^finance/cases/${uuid}/resolve$`),
  ],
};
async function handle(
  req: NextRequest,
  context: { params: Promise<{ parts?: string[] }> },
) {
  const path = (await context.params).parts?.join("/") || "";
  if (!routes[req.method]?.some((r) => r.test(path)) || req.nextUrl.search)
    return json({ message: "Route indisponible." }, 404);
  return sessionRequest(req, async (session) => {
    let body: unknown;
    if (req.method !== "GET") {
      try {
        body = await readBody(req, 8192);
      } catch {
        return json({ message: "Vérifiez le formulaire." }, 400);
      }
    }
    const result = await upstream(
      session,
      "api",
      "/billing/" + path,
      req.method,
      body,
    );
    return json(result.data, result.status);
  });
}
export const GET = handle,
  POST = handle,
  PUT = handle;
