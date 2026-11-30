"use client";
import Link from "next/link";
import { Icon } from "../Icon";
import { Disclosure } from "../ui/Disclosure";
import { RelativeTime } from "../ui/RelativeTime";
import type { Comment } from "./comment-types";

type Props = {
  comment: Comment;
  creator?: string;
  replies?: Comment[];
  nested?: boolean;
  orphan?: boolean;
  collapsed: Set<string>;
  pendingLikes: Set<string>;
  canInteract: boolean;
  onToggle: (id: string) => void;
  onReply: (comment: Comment) => void;
  onDelete: (comment: Comment) => void;
  onLike: (comment: Comment) => void;
};
export function CommentItem({ comment, replies = [], nested, orphan, ...props }: Props) {
  const { creator, canInteract, collapsed, pendingLikes, onReply, onDelete, onLike, onToggle } = props;
  return <li className={nested ? "comment-item comment-reply" : "comment-item"}>
    <div className="comment-row">
      <Link className="comment-avatar" href={"/profil/" + comment.author.username} aria-label={"Profil de " + comment.author.displayName}>{comment.author.displayName[0]?.toUpperCase() || comment.author.username[0]?.toUpperCase()}</Link>
      <div className="comment-body">
        {comment.pinned && <small className="comment-pinned">Épinglé par le créateur</small>}
        <Link className="comment-author" href={"/profil/" + comment.author.username}>{comment.author.displayName || comment.author.username}</Link>
        {comment.author.username === creator && <small className="comment-creator">Créateur</small>}
        {orphan && <small className="comment-context">En réponse à un commentaire précédent</small>}
        <p>{comment.text}</p>
        <div className="comment-meta">
          <RelativeTime value={comment.createdAt} />
          {!nested && !comment.parentId && canInteract && <button type="button" onClick={() => onReply(comment)}>Répondre</button>}
          {comment.canDelete && <Disclosure className="comment-menu" label={"Options du commentaire de " + comment.author.username} trigger={<Icon name="more" size={20} />}><button type="button" onClick={() => onDelete(comment)}>Supprimer le commentaire</button></Disclosure>}
        </div>
      </div>
      {typeof comment.likes === "number" && <button className="comment-like" type="button" title="J’aime ce commentaire" aria-label={"J’aime le commentaire de " + comment.author.username} aria-pressed={!!comment.liked} disabled={!canInteract || pendingLikes.has(comment.id)} onClick={() => onLike(comment)}><Icon name="heart" size={16} /><span>{comment.likes}</span></button>}
    </div>
    {replies.length > 0 && <>
      <button type="button" className="comment-thread-toggle" aria-expanded={!collapsed.has(comment.id)} onClick={() => onToggle(comment.id)}>{collapsed.has(comment.id) ? "Afficher" : "Masquer"} les réponses ({replies.length})</button>
      {!collapsed.has(comment.id) && <ol className="comment-thread">{replies.map(row => <CommentItem key={row.id} {...props} comment={row} nested />)}</ol>}
    </>}
  </li>;
}
