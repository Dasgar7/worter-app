export type Kind = 'text' | 'image' | 'video' | 'short';
export type Vote = 'like' | 'dislike' | null;
export type Comment = { id: string; text: string; at: number };
export type Post = { id: string; kind: Kind; title: string; text: string; media?: string; likes: number; dislikes: number; vote: Vote; comments: Comment[]; at: number };
export type Story = { id: string; media: string; video: boolean; at: number };
export type Msg = { id: string; me: boolean; text: string };

// Older saved posts have fewer fields; fill in the gaps.
export function normalize(p: any): Post {
  return {
    id: String(p.id), kind: p.kind ?? 'text', title: p.title ?? '', text: p.text ?? '',
    media: p.media ?? p.uri, likes: p.likes ?? 0, dislikes: p.dislikes ?? 0,
    vote: p.vote ?? (p.liked ? 'like' : null), comments: p.comments ?? [], at: p.at ?? (Number(p.id) || Date.now()),
  };
}
