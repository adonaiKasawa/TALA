import { NextRequest, NextResponse } from "next/server";
import { config } from "@/lib/config";
import { json, sessionRequest } from "@/lib/http";
import { accessToken } from "@/lib/oidc";

const limit = 6 * 1024 * 1024;
const mediaTypes = ["image/jpeg", "image/png", "video/mp4"];

export async function POST(req: NextRequest) {
  return sessionRequest(req, async (session) => {
    const type = req.headers.get("content-type");
    if (
      !type ||
      !mediaTypes.includes(type) ||
      req.headers.has("content-encoding")
    )
      return json(
        { message: "Choisissez une image JPEG/PNG ou une vidéo MP4." },
        400,
      );
    if (Number(req.headers.get("content-length")) > limit)
      return json({ message: "Une story peut peser jusqu’à 6 Mio." }, 413);

    const reader = req.body?.getReader();
    if (!reader) return json({ message: "Choisissez un fichier." }, 400);
    const chunks: Uint8Array[] = [];
    let length = 0;
    for (;;) {
      const part = await reader.read();
      if (part.done) break;
      length += part.value.length;
      if (length > limit) {
        await reader.cancel();
        return json({ message: "Une story peut peser jusqu’à 6 Mio." }, 413);
      }
      chunks.push(part.value);
    }
    const c = config();
    const token = await accessToken(session, c.apiAudience);
    const response = await fetch(c.api + "/api/v1/stories", {
      method: "POST",
      headers: {
        authorization: "Bearer " + token,
        "content-type": type,
        "x-story-caption": req.headers.get("x-story-caption") || "",
      },
      body: Buffer.concat(chunks, length),
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(40_000),
    });
    return new NextResponse(response.body, {
      status: response.status,
      headers: {
        "Content-Type": "application/json",
        "Cache-Control": "no-store",
      },
    });
  });
}
