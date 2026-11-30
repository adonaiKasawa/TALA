"use client";
import type { RefObject, FormEvent } from "react";
import { Icon } from "../Icon";
import type { Comment } from "./comment-types";

export function CommentComposer({ id, text, reply, busy, input, status, onText, onCancel, onSubmit }: {
  id: string; text: string; reply: Comment | null; busy: boolean; status: string;
  input: RefObject<HTMLTextAreaElement | null>;
  onText: (value: string) => void; onCancel: () => void; onSubmit: (event: FormEvent) => void;
}) {
  return <form className="comment-composer" onSubmit={onSubmit}>
    {reply && <div className="comment-reply-context"><span>Réponse à <strong>@{reply.author.username}</strong></span><button type="button" aria-label="Annuler la réponse" onClick={onCancel}><Icon name="close" size={16} /></button></div>}
    <label htmlFor={"comment-" + id}>Votre commentaire</label>
    <textarea ref={input} id={"comment-" + id} style={!text ? { height: "auto" } : undefined} placeholder={reply ? "Votre réponse…" : "Ajoutez votre regard…"} required maxLength={1000} rows={2} value={text} disabled={busy} onChange={event => {
      onText(event.target.value);
      event.target.style.height = "auto";
      event.target.style.height = Math.min(event.target.scrollHeight, 160) + "px";
    }} />
    {status && <p className="comment-success" role="status">{status}</p>}
    <div className="comment-composer-footer"><small>{text.length} / 1000</small><button type="submit" disabled={busy || !text.trim()}>{busy ? "Publication…" : "Publier le commentaire"}</button></div>
  </form>;
}
