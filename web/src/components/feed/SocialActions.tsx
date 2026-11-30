"use client";
import { Icon } from "@/components/Icon";
import Image from "next/image";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { createPortal } from "react-dom";
import { useDismissible } from "../ui/useDismissible";
import { Comments } from "./Comments";
import type { FeedItem, Send } from "./api";
const sidebarQuery = "(min-width: 1251px)";
function subscribeSidebar(changed: () => void) {
  const media = window.matchMedia(sidebarQuery);
  media.addEventListener("change", changed);
  return () => media.removeEventListener("change", changed);
}
const sidebarVisible = () => window.matchMedia(sidebarQuery).matches;
const serverSidebarVisible = () => false;
type Summary = {
  likes: number;
  liked: boolean;
  saved: boolean;
  following: boolean;
  own: boolean;
  canInteract: boolean;
};
export function SocialActions({
  item,
  send,
  removed,
  panelChanged,
  commentsTarget,
  onCommentsRequest,
  inline = false,
}: {
  item: FeedItem;
  send: Send;
  removed: () => void;
  panelChanged: (open: boolean) => void;
  commentsTarget?: HTMLElement | null;
  onCommentsRequest?: () => boolean;
  inline?: boolean;
}) {
  const wide = useSyncExternalStore(
    subscribeSidebar,
    sidebarVisible,
    serverSidebarVisible,
  );
  const docked = wide && !!commentsTarget;
  const commentsButton = useRef<HTMLButtonElement>(null);
  const [summary, setSummary] = useState<Summary | null>(null),
    [notice, setNotice] = useState(""),
    [pending, setPending] = useState(false),
    [comments, setComments] = useState(false),
    [more, setMore] = useState(false);
  const menuRoot = useDismissible<HTMLDivElement>(more, () => setMore(false));
  useEffect(() => {
    panelChanged(comments && !docked);
    return () => panelChanged(false);
  }, [comments, docked, panelChanged]);
  function closeComments() {
    setComments(false);
    // The native modal makes the page inert until React unmounts it.
    requestAnimationFrame(() => commentsButton.current?.focus());
  }
  const load = useCallback(
    async () => setSummary(await send<Summary>(`/videos/${item.id}/social`)),
    [item.id, send],
  );
  useEffect(() => {
    let alive = true;
    send<Summary>(`/videos/${item.id}/social`)
      .then((r) => {
        if (alive) setSummary(r);
      })
      .catch((e) => {
        if (alive) setNotice(e.message);
      });
    return () => {
      alive = false;
    };
  }, [item.id, send]);
  async function act(work: () => Promise<unknown>) {
    if (pending) return;
    setPending(true);
    setNotice("");
    try {
      await work();
      await load();
    } catch (e) {
      setNotice((e as Error).message);
    } finally {
      setPending(false);
    }
  }
  async function share() {
    const url = location.origin + "/regarder/" + item.id;
    if (navigator.share) await navigator.share({ title: item.title, url });
    else {
      await navigator.clipboard.writeText(url);
      setNotice("Lien copié.");
    }
  }
  return (
    <div ref={menuRoot} className={"social-actions" + (inline ? " social-actions-inline" : "")}>
      <a className="social-creator" href={"/profil/" + item.creator.username} aria-label={"Profil de " + item.creator.displayName} title={item.creator.displayName}>
        {item.creator.avatarUrl ? <Image src={item.creator.avatarUrl} alt="" width={44} height={44} unoptimized /> : item.creator.username[0]?.toUpperCase()}
      </a>
      {summary && !summary.own && <button className="social-follow" title={summary.following ? "Se désabonner" : "S’abonner"} aria-label={summary.following ? "Se désabonner" : "S’abonner"} aria-pressed={summary.following} disabled={pending} onClick={() => void act(() => send(`/creators/${item.creator.username}/relations/follow`, summary.following ? "DELETE" : "PUT"))}><Icon name={summary.following ? "user" : "plus"} size={18} /></button>}
      <button
        title="J’aime"
        aria-pressed={summary?.liked || false}
        disabled={pending}
        onClick={() =>
          void act(() =>
            send(
              `/videos/${item.id}/reactions/like`,
              summary?.liked ? "DELETE" : "PUT",
            ),
          )
        }
      >
        <Icon name="heart" />
        <span>{summary ? summary.likes : "—"}</span>
        <span className="sr-only">J’aime</span>
      </button>
      <button
        title="Commentaires"
        ref={commentsButton}
        aria-expanded={comments}
        onClick={() => {
          if (onCommentsRequest?.()) return;
          setComments(true);
        }}
      >
        <Icon name="comment" />
        <span className="sr-only">Commentaires</span>
      </button>
      <button
        title="Partager"
        onClick={() =>
          void share().catch((e) => {
            if (e.name !== "AbortError")
              setNotice("Copie impossible. Utilisez le lien de lecture.");
          })
        }
      >
        <Icon name="share" />
        <span className="sr-only">Partager</span>
      </button>
      <button
        title={summary?.saved ? "Enregistrée" : "Enregistrer"}
        aria-pressed={summary?.saved || false}
        disabled={pending}
        onClick={() =>
          void act(() =>
            send(
              `/videos/${item.id}/reactions/save`,
              summary?.saved ? "DELETE" : "PUT",
            ),
          )
        }
      >
        <Icon name="bookmark" />
        <span className="sr-only">
          {summary?.saved ? "Enregistrée" : "Enregistrer"}
        </span>
      </button>
      <button data-disclosure-trigger title="Options" aria-expanded={more} onClick={() => setMore((v) => !v)}>
        <Icon name="more" />
        <span className="sr-only">Options</span>
      </button>
      {more && (
        <div data-disclosure-panel className="feed-more">
          {!summary?.own && (
            <button
              aria-pressed={summary?.following || false}
              disabled={pending}
              onClick={() =>
                void act(() =>
                  send(
                    `/creators/${item.creator.username}/relations/follow`,
                    summary?.following ? "DELETE" : "PUT",
                  ),
                )
              }
            >
              <Icon name="plus" />
              <span>{summary?.following ? "Abonné" : "S’abonner"}</span>
            </button>
          )}

          <button
            onClick={() =>
              void act(async () => {
                await send(
                  `/videos/${item.id}/reactions/not_interested`,
                  "PUT",
                );
                removed();
              })
            }
          >
            Pas intéressé
          </button>
          {!summary?.own && (
            <>
              <button
                onClick={() =>
                  void act(async () => {
                    await send(
                      `/creators/${item.creator.username}/relations/mute`,
                      "PUT",
                    );
                    removed();
                  })
                }
              >
                Masquer ce créateur
              </button>
              <button
                onClick={() =>
                  void act(async () => {
                    if (
                      !confirm(
                        "Bloquer ce créateur et supprimer vos abonnements réciproques ?",
                      )
                    )
                      return;
                    await send(
                      `/creators/${item.creator.username}/relations/block`,
                      "PUT",
                    );
                    removed();
                  })
                }
              >
                Bloquer ce créateur
              </button>
              <button
                onClick={() =>
                  void act(async () => {
                    await send(
                      `/creators/${item.creator.username}/relations/restrict`,
                      "PUT",
                    );
                    setNotice(
                      "Ses commentaires sur vos vidéos seront visibles uniquement par leur auteur.",
                    );
                  })
                }
              >
                Restreindre ses commentaires
              </button>
            </>
          )}
          <a
            href={
              "https://wa.me/?text=" +
              encodeURIComponent(
                item.title +
                  " " +
                  (typeof location === "undefined" ? "" : location.origin) +
                  "/regarder/" +
                  item.id,
              )
            }
            target="_blank"
            rel="noopener noreferrer"
          >
            Partager sur WhatsApp
          </a>
          <a href={"/regarder/" + item.id}>Lien de lecture</a>
        </div>
      )}
      {notice && (
        <p role="status" className="feed-notice">
          {notice}{" "}
          {!summary?.canInteract && <a href="/auth/login">Se connecter</a>}
        </p>
      )}
      {comments &&
        (docked && commentsTarget ? (
          createPortal(
            <Comments id={item.id} creator={item.creator.username} send={send} close={closeComments} canInteract={summary?.canInteract} inline />,
            commentsTarget,
          )
        ) : (
          <Comments id={item.id} creator={item.creator.username} send={send} close={closeComments} canInteract={summary?.canInteract} />
        ))}
    </div>
  );
}
