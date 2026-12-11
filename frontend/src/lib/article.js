// One place to map your API article shape to what the UI needs.
// Edit the right-hand side if your FastAPI field names differ.
export function normalizeArticle(a = {}) {
  return {
    raw: a,
    articleId: a.article_id ?? a.id ?? null,
    slug: a.slug,
    title: a.title ?? "",
    summary: a.summary ?? a.excerpt ?? a.description ?? "",
    image: a.featured_image?.url ?? a.image_url ?? a.cover_image ?? a.image ?? "",
    category: a.category ?? a.topic ?? "",
    destination: a.destination ?? "",
    country: a.country ?? "",
    publishedAt: a.published_at ?? a.created_at ?? a.date ?? "",
    likes: Number(a.likes_count ?? a.likes ?? a.like_count ?? 0),
    shares: Number(a.shares_count ?? a.shares ?? a.share_count ?? 0),
    comments: Number(a.comments_count ?? a.comment_count ?? 0),
  };
}

export function formatDate(value) {
  if (!value) return "";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "";
  return new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", day: "numeric", month: "short", year: "numeric" }).format(d);
}

export const placeOf = (a) => [a.destination, a.country].filter(Boolean).join(", ");

// Default Share action: native sheet on phones, copy link elsewhere.
export async function shareArticle(a) {
  const url = `${window.location.origin}/article/${encodeURIComponent(a.slug)}`;
  try {
    if (navigator.share) {
      await navigator.share({ title: a.title, text: a.summary, url });
      return "shared";
    }
    await navigator.clipboard.writeText(url);
    return "copied";
  } catch {
    return "failed";
  }
}
