import { createStep, createWorkflow, StepResponse, WorkflowResponse } from "@medusajs/framework/workflows-sdk"
import { PRODUCT_REVIEW_MODULE } from "../modules/product-review"
import type ProductReviewService from "../modules/product-review/service"
import { ImportReviewsSchema, type ImportReviewsInput } from "../lib/product-reviews/schemas"
import { assertReviewManager } from "../lib/product-reviews/access"
import { assertImportApproval, previewReviewImport } from "../lib/product-reviews/import"

type ImportInput = ImportReviewsInput & { actor_id: string }

export const importProductReviewsStep = createStep("import-product-reviews", async (input: ImportInput, { container }) => {
  await assertReviewManager(container, input.actor_id)
  const { actor_id: _actorId, ...body } = input
  const data = ImportReviewsSchema.parse(body)
  const preview = await previewReviewImport(container, data)
  if (!data.apply) return new StepResponse({ ...preview.summary, created: 0 }, [])
  assertImportApproval(data, preview)
  const service = container.resolve<ProductReviewService>(PRODUCT_REVIEW_MODULE)
  const created = preview.candidates.length ? await service.createProductReviews(preview.candidates) : []
  return new StepResponse({ ...preview.summary, created: created.length }, created.map((review) => review.id))
}, async (createdIds: string[] | undefined, { container }) => {
  if (createdIds?.length) await container.resolve<ProductReviewService>(PRODUCT_REVIEW_MODULE).deleteProductReviews(createdIds)
})

export const importProductReviewsWorkflow = createWorkflow("import-product-reviews", function (input: ImportInput) {
  return new WorkflowResponse(importProductReviewsStep(input))
})
