import { createHash } from "node:crypto"

export const digestReview = (value: unknown) => createHash("sha256").update(JSON.stringify(value)).digest("hex")

export function reviewSubmissionKey(productId: string, email: string) {
  return digestReview([productId, email.trim().toLowerCase()])
}

export function publicReview(review: {
  id: string; display_name: string; title: string | null; content: string;
  rating: number; verified: boolean; reviewed_at: Date | string;
}) {
  return {
    id: review.id,
    display_name: review.display_name,
    title: review.title,
    content: review.content,
    rating: Number(review.rating),
    verified: review.verified,
    reviewed_at: new Date(review.reviewed_at).toISOString(),
  }
}
