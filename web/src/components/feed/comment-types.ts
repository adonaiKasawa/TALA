export type Comment = {
  id: string;
  text: string;
  parentId: string | null;
  createdAt: string;
  author: { username: string; displayName: string };
  canDelete: boolean;
  pinned?: boolean;
  likes?: number;
  liked?: boolean;
};
export type CommentsPage = { items: Comment[]; nextCursor: string | null };
