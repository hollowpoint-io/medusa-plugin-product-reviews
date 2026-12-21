import { SubmitReviewSchema, ImportReviewSchema, ModerateReviewsSchema, StoreReviewsQuery } from "../schemas"
import { publicReview, reviewSubmissionKey } from "../contract"
import { previewReviewImport, assertImportApproval } from "../import"
import { assertReviewManager } from "../access"

const guest = { product_id: "prod_fixture", display_name: " Fixture ", email: " CUSTOMER@EXAMPLE.COM ", rating: 4, content: " Useful review " }
const historical = {
  source_id: "old-1", source_product_id: "101", display_name: "Fixture reviewer", email: null,
  content: "Historical review", title: "", rating: 2, status: "approved", reviewed_at: "2020-01-02T13:00:00Z", verified: true,
}

describe("review contracts", () => {
  it("normalizes guest input without requiring an account", () => {
    expect(SubmitReviewSchema.parse(guest)).toMatchObject({ email: "customer@example.com", display_name: "Fixture", content: "Useful review" })
  })
  it.each([0, 6, 4.5, "5", NaN])("rejects invalid rating %s", (rating) => {
    expect(SubmitReviewSchema.safeParse({ ...guest, rating }).success).toBe(false)
  })
  it.each([{ verified: true }, { status: "approved" }, { customer_id: "cus_other" }, { content: " " }, { email: "invalid" }])("rejects forged or invalid input %j", (change) => {
    expect(SubmitReviewSchema.safeParse({ ...guest, ...change }).success).toBe(false)
  })
  it("rejects arbitrary public fields and filters", () => {
    expect(StoreReviewsQuery.safeParse({ product_id: "prod_fixture", fields: "*" }).success).toBe(false)
    expect(StoreReviewsQuery.safeParse({ product_id: "prod_fixture", status: "pending" }).success).toBe(false)
  })
  it("keeps public review responses explicitly private-data-free", () => {
    const row = { ...historical, id: "rev_fixture", email: "private@example.com", customer_id: "cus_private", source: "private", submission_key: "private", reviewed_at: new Date(historical.reviewed_at) }
    expect(publicReview(row)).toEqual({
      id: "rev_fixture", display_name: historical.display_name, title: "", content: historical.content,
      rating: 2, verified: true, reviewed_at: "2020-01-02T13:00:00.000Z",
    })
  })
  it("deduplicates case and whitespace variations of an email for the same product", () => {
    expect(reviewSubmissionKey("prod_fixture", " PERSON@example.com ")).toBe(reviewSubmissionKey("prod_fixture", "person@example.com"))
    expect(reviewSubmissionKey("prod_other", "person@example.com")).not.toBe(reviewSubmissionKey("prod_fixture", "person@example.com"))
  })
  it("requires a rejection reason", () => {
    expect(ModerateReviewsSchema.safeParse({ ids: ["rev_fixture"], status: "rejected" }).success).toBe(false)
    expect(ModerateReviewsSchema.parse({ ids: ["rev_fixture"], status: "rejected", reason: "Spam" }).reason).toBe("Spam")
  })
  it("enforces optional staff-access catalog.manage and works standalone when absent", async () => {
    const standalone = { resolve: () => { throw new Error("not registered") } } as never
    await expect(assertReviewManager(standalone, "user_1")).resolves.toBeUndefined()
    await expect(assertReviewManager(standalone, "")).rejects.toThrow(/authentication/i)

    const readerOnly = {
      resolve: () => ({
        getAccessForUser: async () => ({ administrator: false, disabled: false, permissions: ["catalog.read"] }),
      }),
    } as never
    await expect(assertReviewManager(readerOnly, "user_2")).rejects.toThrow(/Catalogue management/)

    const manager = {
      resolve: () => ({
        getAccessForUser: async () => ({ administrator: false, disabled: false, permissions: ["catalog.manage"] }),
      }),
    } as never
    await expect(assertReviewManager(manager, "user_3")).resolves.toBeUndefined()
  })
  it("rejects unknown import status and invalid dates rather than inventing replacements", () => {
    expect(ImportReviewSchema.safeParse({ ...historical, status: "unknown" }).success).toBe(false)
    expect(ImportReviewSchema.safeParse({ ...historical, reviewed_at: "yesterday" }).success).toBe(false)
  })
})

describe("review import preview", () => {
  function fixture(existing: unknown[] = []) {
    const query = { graph: jest.fn().mockResolvedValue({ data: [{ id: "prod_fixture", metadata: { shopify_id: "101" } }] }) }
    const service = { listProductReviews: jest.fn().mockResolvedValue(existing) }
    const container = { resolve: (name: string) => name === "query" ? query : service } as never
    return { container, query, service }
  }
  it("preserves low ratings, dates, status and verified provenance", async () => {
    const { container } = fixture()
    const preview = await previewReviewImport(container, { source: "fixture", rows: [historical], apply: false })
    expect(preview.candidates[0]).toMatchObject({ rating: 2, status: "approved", reviewed_at: new Date(historical.reviewed_at), verification_basis: "source" })
    expect(preview.summary).toMatchObject({ to_create: 1, unchanged: 0, exceptions: [] })
  })
  it("deduplicates same-file rows and recognizes a rerun after moderation", async () => {
    const { container } = fixture()
    const input = { source: "fixture", rows: [historical, historical], apply: false }
    const first = await previewReviewImport(container, input)
    expect(first.summary).toMatchObject({ to_create: 1, duplicates: 1 })
    const second = await previewReviewImport(fixture([{ ...first.candidates[0], id: "rev_fixture", status: "rejected" }]).container, input)
    expect(second.summary).toMatchObject({ to_create: 0, unchanged: 1, duplicates: 1, exceptions: [] })
    expect(second.summary.approval_hash).toBe(first.summary.approval_hash)
  })
  it("reports malformed rows, unmapped products and conflicting source IDs", async () => {
    const { container } = fixture()
    const preview = await previewReviewImport(container, {
      source: "fixture", apply: false,
      rows: [historical, { ...historical, rating: 5 }, { ...historical, source_id: "bad", rating: 0 }, { ...historical, source_id: "missing", source_product_id: "404" }],
    })
    expect(preview.summary.exceptions.map((item) => item.code)).toEqual(["conflicting_source_id", "invalid_rating", "unmapped_product"])
    expect(() => assertImportApproval({ source: "fixture", rows: [], apply: true, approval_hash: preview.summary.approval_hash }, preview)).toThrow("Resolve")
  })
  it("requires the exact dry-run approval hash", async () => {
    const preview = await previewReviewImport(fixture().container, { source: "fixture", rows: [historical], apply: false })
    expect(() => assertImportApproval({ source: "fixture", rows: [historical], apply: true }, preview)).toThrow("fresh dry run")
  })
  it("checks all product-match pages before accepting a source identity", async () => {
    const { container, query } = fixture()
    query.graph.mockResolvedValueOnce({ data: Array.from({ length: 200 }, (_, index) => ({ id: "prod_" + index, metadata: { shopify_id: index ? "other" : "101" } })) })
      .mockResolvedValueOnce({ data: [{ id: "prod_duplicate", metadata: { shopify_id: "101" } }] })
    const preview = await previewReviewImport(container, { source: "fixture", rows: [historical], apply: false })
    expect(query.graph).toHaveBeenCalledTimes(2)
    expect(preview.summary.exceptions).toEqual([{ row: 1, code: "ambiguous_product" }])
    expect(preview.candidates).toHaveLength(0)
  })
})
