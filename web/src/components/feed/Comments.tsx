"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { Icon } from "../Icon";
import type { Send } from "./api";
import { CommentItem } from "./CommentItem";
import { CommentComposer } from "./CommentComposer";
import type { Comment, CommentsPage as Page } from "./comment-types";

/** The API paginates comments and replies together, in chronological order. */
export function Comments({ id, creator, send, close, inline = false, canInteract = false, persistent = false }: {
  id: string;
  creator?: string;
  send: Send;
  close: () => void;
  inline?: boolean;
  canInteract?: boolean;
  persistent?: boolean;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const input = useRef<HTMLTextAreaElement>(null);
  const alive = useRef(false);
  const paging = useRef(false);
  const gesture = useRef<number | null>(null);
  const [rows, setRows] = useState<Comment[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [text, setText] = useState("");
  const [status, setStatus] = useState("");
  const [reply, setReply] = useState<Comment | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [busy, setBusy] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());
  const [pendingLikes, setPendingLikes] = useState<Set<string>>(new Set());

  useEffect(() => {
    alive.current = true;
    return () => { alive.current = false; };
  }, []);
  useEffect(() => {
    const el = dialog.current;
    if (!inline) el?.showModal();
    return () => el?.close();
  }, [inline]);
  useEffect(() => {
    if (!inline || persistent) return;
    const escape = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !event.defaultPrevented && !document.querySelector("dialog[open]")) {
        event.preventDefault();
        close();
      }
    };
    document.addEventListener("keydown", escape);
    return () => document.removeEventListener("keydown", escape);
  }, [inline, close, persistent]);

  const load = useCallback(async (after?: string, preserveCount = 0) => {
    if (paging.current) return;
    paging.current = true;
    if (after) setLoadingMore(true);
    else setLoading(true);
    try {
      let page = await send<Page>(`/videos/${id}/comments${after ? "?cursor=" + encodeURIComponent(after) : ""}`);
      while (!after && page.nextCursor && page.items.length < preserveCount && alive.current) {
        const next: Page = await send<Page>(`/videos/${id}/comments?cursor=${encodeURIComponent(page.nextCursor)}`);
        page = { ...next, items: [...page.items, ...next.items.filter(row => !page.items.some(existing => existing.id === row.id))] };
      }
      if (!alive.current) return;
      setRows(old => after ? [...old, ...page.items.filter(row => !old.some(previous => previous.id === row.id))] : page.items);
      setCursor(page.nextCursor);
      setError("");
    } catch (failure) {
      if (alive.current) setError((failure as Error).message);
    } finally {
      paging.current = false;
      if (alive.current) { setLoading(false); setLoadingMore(false); }
    }
  }, [id, send]);
  useEffect(() => {
    // Keep Strict Mode's first, cancelled setup from owning the request.
    const timer = setTimeout(() => void load(), 0);
    return () => clearTimeout(timer);
  }, [load]);

  async function like(comment: Comment) {
    if (pendingLikes.has(comment.id)) return;
    setPendingLikes(old => new Set(old).add(comment.id));
    try {
      await send(`/comments/${comment.id}/like`, comment.liked ? "DELETE" : "PUT");
      if (alive.current) setRows(old => old.map(row => row.id === comment.id ? {
        ...row, liked: !comment.liked, likes: Math.max(0, (row.likes || 0) + (comment.liked ? -1 : 1)),
      } : row));
    } catch (failure) {
      if (alive.current) setError((failure as Error).message);
    } finally {
      if (alive.current) setPendingLikes(old => { const next = new Set(old); next.delete(comment.id); return next; });
    }
  }

  const byId = new Map(rows.map(row => [row.id, row]));
  const roots = rows.filter(row => !row.parentId || !byId.has(row.parentId));
  const children = new Map<string, Comment[]>();
  for (const row of rows) {
    if (!row.parentId) continue;
    const replies = children.get(row.parentId);
    if (replies) replies.push(row);
    else children.set(row.parentId, [row]);
  }
  function remove(comment: Comment) {
    if (!confirm("Supprimer ce commentaire et ses réponses ?")) return;
    void send(`/videos/${id}/comments/${comment.id}`, "DELETE").then(() => {
      if (!alive.current) return;
      setRows(old => old.filter(row => row.id !== comment.id && row.parentId !== comment.id));
      if (reply?.id === comment.id) setReply(null);
    }).catch(failure => { if (alive.current) setError(failure.message); });
  }
  const content = <>
    {!inline && <div className="comments-sheet-handle" onTouchStart={event => { gesture.current = event.touches[0].clientY; }} onTouchEnd={event => {
      if (gesture.current === null) return;
      const delta = event.changedTouches[0].clientY - gesture.current;
      gesture.current = null;
      if (delta > 70) { if (expanded) setExpanded(false); else close(); }
      if (delta < -40) setExpanded(true);
    }}>
      <button type="button" aria-label={expanded ? "Réduire les commentaires" : "Agrandir les commentaires"} aria-expanded={expanded} onClick={() => setExpanded(value => !value)}><span /></button>
    </div>}
    <header>
      <div><h2>Commentaires</h2><small>La conversation continue.</small></div>
      {!persistent && <button autoFocus type="button" onClick={close} title="Fermer les commentaires" aria-label="Fermer les commentaires"><Icon name="close" size={20} /></button>}
    </header>
    <div className="comments-list" aria-busy={loading || loadingMore}>
      {error && <p role="alert" className="notice error">{error} <button type="button" onClick={() => void load(cursor || undefined)}>Réessayer</button></p>}
      {loading && !rows.length && <div className="comments-loading" role="status"><div className="feed-skeleton" aria-hidden="true"><span /><span /><span /></div>Chargement des commentaires…</div>}
      {!loading && !error && !rows.length && <div className="comments-empty"><Icon name="comment" size={32} /><h3>Le premier mot est à vous.</h3><p>Aucun commentaire pour le moment.</p></div>}
      <ol className="comment-roots">{roots.map(row => <CommentItem key={row.id} comment={row} creator={creator} replies={children.get(row.id)} orphan={!!row.parentId && !byId.has(row.parentId)} collapsed={collapsed} pendingLikes={pendingLikes} canInteract={canInteract} onLike={comment => void like(comment)} onDelete={remove} onReply={comment => { setReply(comment); input.current?.focus(); }} onToggle={commentId => setCollapsed(old => { const next = new Set(old); if (next.has(commentId)) next.delete(commentId); else next.add(commentId); return next; })} />)}</ol>
      {cursor && <button className="comments-load-more" disabled={loadingMore || loading} onClick={() => void load(cursor)}>{loadingMore ? "Chargement…" : "Voir plus de commentaires"}</button>}
    </div>
    {canInteract ? <CommentComposer id={id} text={text} reply={reply} busy={busy} input={input} status={status} onText={value => { setText(value); setStatus(""); }} onCancel={() => { setReply(null); input.current?.focus(); }} onSubmit={async event => {
      event.preventDefault();
      if (busy || !text.trim()) return;
      setBusy(true); setStatus("");
      try {
        await send(`/videos/${id}/comments`, "POST", { text: text.trim(), ...(reply ? { parentId: reply.id } : {}) });
        if (!alive.current) return;
        setText(""); setReply(null); setStatus("Votre commentaire a été publié.");
        await load(undefined, rows.length);
      } catch (failure) {
        if (alive.current) setError((failure as Error).message);
      } finally { if (alive.current) setBusy(false); }
    }} /> : <div className="comment-login"><a className="button" href="/auth/login">Se connecter pour commenter</a><small>Partagez votre regard avec la communauté.</small></div>}
  </>;
  return inline ? <section className="feed-panel feed-panel-inline comments-panel" aria-label="Commentaires">{content}</section> : <dialog ref={dialog} className={"feed-panel comments-panel" + (expanded ? " sheet-expanded" : "")} aria-label="Commentaires" onCancel={event => { event.preventDefault(); close(); }} onClick={event => { if (event.target === event.currentTarget) { const bounds = event.currentTarget.getBoundingClientRect(); if (event.clientX < bounds.left || event.clientY < bounds.top) close(); } }}>{content}</dialog>;
}
