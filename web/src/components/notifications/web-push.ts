import { community } from "../feed/api";
const storageKey = "tala:push-device";
export async function enableWebPush(csrf: string, publicKey: string) {
  if (
    !("serviceWorker" in navigator) ||
    !("PushManager" in window) ||
    !("Notification" in window)
  )
    throw Error(
      "Ce navigateur ne permet pas les notifications sur cet appareil."
    );
  if (!publicKey)
    throw Error(
      "Les notifications sur cet appareil ne sont pas encore disponibles."
    );
  if ((await Notification.requestPermission()) !== "granted")
    throw Error(
      "Les notifications sont désactivées dans les autorisations du navigateur."
    );
  const registration = await navigator.serviceWorker.register(
    "/tala-push-sw.js"
  );
  await navigator.serviceWorker.ready;
  let subscription = await registration.pushManager.getSubscription();
  const devices = await community<{ id: string }[]>(
    "/me/push-devices",
    "GET",
    undefined,
    csrf
  );
  const currentId = localStorage.getItem(storageKey);
  if (subscription && !devices.some((device) => device.id === currentId)) {
    await subscription.unsubscribe();
    subscription = null;
  }
  const base64 = publicKey.replace(/-/g, "+").replace(/_/g, "/");
  const applicationServerKey = Uint8Array.from(
    atob(base64.padEnd(Math.ceil(base64.length / 4) * 4, "=")),
    (char) => char.charCodeAt(0)
  );
  subscription ||= await registration.pushManager.subscribe({
    userVisibleOnly: true,
    applicationServerKey,
  });
  try {
    const device = await community<{ id: string }>(
      "/me/push-devices",
      "PUT",
      {
        transport: "web",
        platform: "web",
        subscription: subscription.toJSON(),
      },
      csrf
    );
    localStorage.setItem(storageKey, device.id);
    return device.id;
  } catch (error) {
    await subscription.unsubscribe();
    localStorage.removeItem(storageKey);
    throw error;
  }
}
export async function disableWebPush(csrf: string) {
  const id = localStorage.getItem(storageKey);
  try {
    if (id)
      await community("/me/push-devices/" + id, "DELETE", undefined, csrf);
  } finally {
    const registration =
      "serviceWorker" in navigator
        ? await navigator.serviceWorker.getRegistration("/")
        : undefined;
    await (await registration?.pushManager.getSubscription())?.unsubscribe();
    localStorage.removeItem(storageKey);
  }
}
