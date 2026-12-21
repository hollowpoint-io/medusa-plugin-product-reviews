import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, MedusaError } from "@medusajs/framework/utils"
import type ProductReviewService from "../../modules/product-review/service"
import { PRODUCT_REVIEW_MODULE } from "../../modules/product-review"
import { ImportReviewSchema, type ImportReviewsInput, type ImportReviewInput } from "./schemas"
import { digestReview } from "./contract"

export async function previewReviewImport(container: MedusaContainer, input: ImportReviewsInput) {
  const service = container.resolve<ProductReviewService>(PRODUCT_REVIEW_MODULE)
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const exceptions: { row: number; code: string }[] = []
  const seen = new Map<string, string>()
  const rows: { value: ImportReviewInput; hash: string; row: number }[] = []
  let duplicates = 0
  input.rows.forEach((raw, index) => {
    const parsed = ImportReviewSchema.safeParse(raw)
    if (!parsed.success) {
      exceptions.push({ row: index + 1, code: "invalid_" + parsed.error.issues.map((issue) => issue.path.join(".")).join("_") })
      return
    }
    const value = parsed.data
    const hash = digestReview(value)
    const prior = seen.get(value.source_id)
    if (prior) {
      if (prior !== hash) exceptions.push({ row: index + 1, code: "conflicting_source_id" })
      else duplicates += 1
      return
    }
    seen.set(value.source_id, hash)
    rows.push({ value, hash, row: index + 1 })
  })
  const sourceProductIds = [...new Set(rows.map(({ value }) => value.source_product_id))]
  const productFilters: Record<string, unknown> = { metadata: { shopify_id: sourceProductIds } }
  const products: { id: string; metadata?: Record<string, unknown> | null }[] = []
  if (sourceProductIds.length) {
    for (let offset = 0; ; offset += 200) {
      const { data: page } = await query.graph({
        entity: "product",
        fields: ["id", "metadata"],
        filters: productFilters,
        pagination: { take: 200, skip: offset, order: { id: "ASC" } },
      })
      products.push(...page)
      if (page.length < 200) break
    }
  }
  const mapping = new Map<string, string[]>()
  for (const product of products) {
    const sourceId = String(product.metadata?.shopify_id ?? "")
    mapping.set(sourceId, [...(mapping.get(sourceId) || []), product.id])
  }
  const existing = rows.length ? await service.listProductReviews({
    source: input.source, source_id: rows.map(({ value }) => value.source_id),
  }, { take: rows.length }) : []
  const existingBySource = new Map(existing.map((review) => [review.source_id, review]))
  const candidates: {
    product_id: string; display_name: string; email: string | null; title: string | null; content: string;
    rating: number; status: "pending" | "approved" | "rejected"; reviewed_at: Date; verified: boolean;
    verification_basis: "source" | "none"; source: string; source_id: string; source_hash: string;
  }[] = []
  let unchanged = 0
  for (const { value, hash, row } of rows) {
    const productIds = mapping.get(value.source_product_id) || []
    if (productIds.length !== 1) {
      exceptions.push({ row, code: productIds.length ? "ambiguous_product" : "unmapped_product" })
      continue
    }
    const prior = existingBySource.get(value.source_id)
    if (prior) {
      if (prior.source_hash !== hash || prior.product_id !== productIds[0]) exceptions.push({ row, code: "existing_source_conflict" })
      else unchanged += 1
      continue
    }
    candidates.push({
      product_id: productIds[0],
      display_name: value.display_name,
      email: value.email,
      title: value.title || null,
      content: value.content,
      rating: value.rating,
      status: value.status,
      reviewed_at: new Date(value.reviewed_at),
      verified: value.verified,
      verification_basis: value.verified ? "source" : "none",
      source: input.source,
      source_id: value.source_id,
      source_hash: hash,
    })
  }
  const approvalHash = digestReview({
    source: input.source, rows: input.rows,
    mapping: [...mapping.entries()].sort(([first], [second]) => first.localeCompare(second)),
  })
  const statusCounts = { pending: 0, approved: 0, rejected: 0 }
  const ratingCounts: Record<string, number> = { "1": 0, "2": 0, "3": 0, "4": 0, "5": 0 }
  for (const candidate of candidates) {
    statusCounts[candidate.status] += 1
    ratingCounts[String(candidate.rating)] += 1
  }
  return {
    candidates,
    summary: {
      total: input.rows.length, to_create: candidates.length, unchanged, duplicates,
      exceptions, status_counts: statusCounts, rating_counts: ratingCounts, approval_hash: approvalHash,
    },
  }
}

export function assertImportApproval(input: ImportReviewsInput, preview: Awaited<ReturnType<typeof previewReviewImport>>) {
  if (input.approval_hash !== preview.summary.approval_hash) {
    throw new MedusaError(MedusaError.Types.CONFLICT, "Run a fresh dry run and supply its approval hash.")
  }
  if (preview.summary.exceptions.length) {
    throw new MedusaError(MedusaError.Types.INVALID_DATA, "Resolve the import exceptions before applying this batch.")
  }
}
