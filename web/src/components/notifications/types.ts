export type NotificationItem = {
  id: string;
  kind: string;
  action: string;
  readAt: string | null;
  createdAt: string;
  actor: {
    username: string;
    displayName: string;
    avatarUrl?: string | null;
  } | null;
  video: { id: string; title: string; kind: string } | null;
  commentId?: string;
};
export type NotificationPage = {
  items: NotificationItem[];
  unread: number;
  nextCursor: string | null;
};
export type Preference = { kind: string; inApp: boolean; push: boolean };
export type Settings = {
  items: Preference[];
  push: { web: boolean; fcm: boolean; publicKey?: string };
};
export const categoryLabels: Record<string, string> = {
  comments: "Commentaires et réponses",
  mentions: "Mentions",
  likes: "Réactions",
  follows: "Abonnements",
  payments: "Paiements",
};
export function notificationText(
  item: Pick<NotificationItem, "kind" | "action">,
) {
  if (item.action === "request") return "demande à vous suivre";
  if (item.action === "accepted") return "a accepté votre demande d’abonnement";
  if (item.kind === "likes") return "a aimé votre vidéo";
  if (item.kind === "mentions") return "vous a mentionné dans un commentaire";
  if (item.action === "reply") return "a répondu à votre commentaire";
  if (item.kind === "comments") return "a commenté votre vidéo";
  if (item.kind === "follows") return "vous suit maintenant";
  return "Votre paiement a été actualisé";
}
