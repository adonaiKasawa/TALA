import { NextRequest } from "next/server";
import { config } from "@/lib/config";
import { json, readBody, sessionRequest, upstream } from "@/lib/http";
const uuid = "[a-fA-F0-9-]{36}",
  user = "[a-zA-Z0-9_.]{3,30}";
function allowed(path: string, method: string) {
  const routes: Record<string, RegExp[]> = {
    GET: [
      /^me\/creator\/(overview|videos|comments)$/,
      /^me\/(notifications|notification-settings|push-devices)$/,
      new RegExp(`^me/notifications/${uuid}$`),
      new RegExp(`^me/playback/${uuid}$`),
      /^search$/,
      /^discover$/,
      /^discover\/trends$/,
      /^me\/(creator-suggestions|inbox-overview|collections|follow-requests|stories)$/,
      new RegExp(`^me/collections/${uuid}$`),
      /^discover\/challenges$/,
      /^me\/(library|conversations)$/,
      new RegExp(`^conversations/${uuid}/messages$`),
      /^feed$/,
      /^feed\/stories$/,
      /^me\/(history|creator-controls)$/,
      new RegExp(`^profiles/${user}$`),
      new RegExp(`^profiles/${user}/(pinned|reposts|overview|stories)$`),
      new RegExp(`^creators/${user}/(followers|following)$`),
      new RegExp(`^videos/${uuid}/(social|comments|original-sound|thumbnail)$`),
    ],
    POST: [
      /^me\/story-highlights$/,
      /^me\/conversations$/,
      /^me\/collections$/,
      new RegExp(`^conversations/${uuid}/messages$`),
      /^watch\/impressions$/,
      new RegExp(`^videos/${uuid}/comments$`),
    ],
    PATCH: [new RegExp(`^me/collections/${uuid}$`)],
    PUT: [
      new RegExp(`^me/story-highlights/${uuid}$`),
      new RegExp(`^me/follow-requests/${uuid}$`),
      new RegExp(`^videos/${uuid}/pin$`),
      new RegExp(`^me/collections/${uuid}/videos/${uuid}$`),
      new RegExp(`^me/creator/comments/${uuid}$`),
      new RegExp(`^conversations/${uuid}/request$`),
      /^me\/(notification-settings|push-devices|notifications\/read)$/,
      new RegExp(`^me/notifications/${uuid}/read$`),
      new RegExp(`^me/playback/${uuid}$`),
      new RegExp(`^videos/${uuid}/discovery-links$`),
      new RegExp(`^comments/${uuid}/like$`),
      new RegExp(`^conversations/${uuid}/read$`),
      new RegExp(`^watch/${uuid}$`),
      new RegExp(`^videos/${uuid}/reactions/(like|save|not_interested)$`),
      new RegExp(`^creators/${user}/relations/(follow|block|mute|restrict)$`),
      new RegExp(`^videos/${uuid}/captions/[a-z]{2,3}(-[A-Z]{2})?$`),
    ],
    DELETE: [
      new RegExp(`^me/story-highlights/${uuid}$`),
      new RegExp(`^stories/${uuid}$`),
      new RegExp(`^me/followers/${uuid}$`),
      new RegExp(`^me/collections/${uuid}$`),
      new RegExp(`^me/collections/${uuid}/videos/${uuid}$`),
      new RegExp(`^me/creator/comments/${uuid}$`),
      /^me\/push-devices$/,
      new RegExp(`^me/(notifications|push-devices)/${uuid}$`),
      new RegExp(`^comments/${uuid}/like$`),
      /^me\/history$/,
      new RegExp(`^videos/${uuid}/comments/${uuid}$`),
      new RegExp(`^videos/${uuid}/reactions/(like|save|not_interested)$`),
      new RegExp(`^creators/${user}/relations/(follow|block|mute|restrict)$`),
      new RegExp(`^videos/${uuid}/captions/[a-z]{2,3}(-[A-Z]{2})?$`),
    ],
  };
  return routes[method]?.some((r) => r.test(path));
}
async function handle(
  req: NextRequest,
  ctx: { params: Promise<{ parts?: string[] }> },
) {
  const path = (await ctx.params).parts?.join("/") || "";
  if (!allowed(path, req.method))
    return json({ message: "Route indisponible." }, 404);
  if (req.nextUrl.search.length > 1500)
    return json({ message: "Requête trop longue." }, 400);
  const target = "/" + path + req.nextUrl.search;
  const privateRead =
    path.startsWith("me/") ||
    path === "discover" ||
    path.startsWith("conversations/") ||
    (path === "feed" &&
      req.nextUrl.searchParams.getAll("mode").some((mode) => mode !== "latest"));
  const publicRead = req.method === "GET" && !privateRead;
  if (!publicRead || req.cookies.has("tala_session")) {
    const response = await sessionRequest(req, async (session) => {
      let body: unknown;
      const requiresBody =
        req.method === "POST" || req.method === "PATCH" ||
        (req.method === "PUT" &&
          (path.startsWith("watch/") || path.startsWith("me/story-highlights/") || path.startsWith("me/follow-requests/") || path.startsWith('me/playback/') || path.startsWith('me/creator/comments/') || path.endsWith('/request') || ['me/notification-settings', 'me/push-devices'].includes(path) || path.includes("/captions/") || path.endsWith("/discovery-links") || path.endsWith("/pin")));
      if (requiresBody) {
        try {
          body = await readBody(req);
        } catch {
          return json({ message: "Vérifiez les champs." }, 400);
        }
      }
      const r = await upstream(session, "api", target, req.method, body);
      return json(r.data, r.status);
    });
    if (!publicRead || response.status !== 401) return response;
  }
  try {
    const r = await fetch(config().api + "/api/v1" + target, {
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(10000),
    });
    return json(await r.json(), r.status);
  } catch {
    return json({ message: "Le fil est temporairement indisponible." }, 503);
  }
}
export const GET = handle,
  POST = handle,
  PUT = handle,
  DELETE = handle,
  PATCH = handle;
