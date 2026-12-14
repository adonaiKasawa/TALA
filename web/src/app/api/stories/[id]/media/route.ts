import { NextRequest, NextResponse } from "next/server";
import { config } from "@/lib/config";
import { json, sessionRequest } from "@/lib/http";
import { accessToken } from "@/lib/oidc";

async function read(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  if (!/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(id))
    return json({ message: "Story indisponible." }, 404);
  const c = config();
  async function fetchMedia(token?: string) {
    const range = req.headers.get("range");
    const response = await fetch(c.api + "/api/v1/stories/" + id + "/media", {
      method: req.method,
      headers: {
        ...(range ? { range } : {}),
        ...(token ? { authorization: "Bearer " + token } : {}),
      },
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(15_000),
    });
    const headers = new Headers({
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
      Vary: "Cookie",
    });
    for (const name of [
      "content-type",
      "content-length",
      "accept-ranges",
      "content-range",
    ]) {
      const value = response.headers.get(name);
      if (value) headers.set(name, value);
    }
    return new NextResponse(response.body, {
      status: response.status,
      headers,
    });
  }
  if (req.cookies.has("tala_session")) {
    const response = await sessionRequest(req, async (session) =>
      fetchMedia(await accessToken(session, c.apiAudience)),
    );
    if (response.status !== 401) return response;
  }
  try {
    return await fetchMedia();
  } catch {
    return json({ message: "Le média est momentanément indisponible." }, 503);
  }
}
export const GET = read;
export const HEAD = read;
