import { getStoreReviewSummary } from "../summary"
import { visibleReviewProducts } from "../access"

jest.mock("../access", () => ({ visibleReviewProducts: jest.fn() }))
const visible = jest.mocked(visibleReviewProducts)

function fixture(productIds: string[] = []) {
  const service = { listRatedProductIds: jest.fn().mockResolvedValue(productIds), getProductRatings: jest.fn().mockResolvedValue({}) }
  const container = { resolve: jest.fn().mockReturnValue(service) } as never
  return { service, container }
}

beforeEach(() => visible.mockReset())

it("does not query unscoped product ratings", async () => {
  const { container, service } = fixture(["prod_fixture"])
  expect(await getStoreReviewSummary(container, [])).toMatchObject({ count: 0, average: 0 })
  expect(service.listRatedProductIds).not.toHaveBeenCalled()
})

it("handles an empty approved dataset without product queries", async () => {
  expect(await getStoreReviewSummary(fixture().container, ["sc_fixture"])).toEqual({
    average: 0, count: 0, distribution: { "1": 0, "2": 0, "3": 0, "4": 0, "5": 0 },
  })
  expect(visible).not.toHaveBeenCalled()
})

it("includes all batches, excludes invisible products and weights reviews rather than product averages", async () => {
  const productIds = Array.from({ length: 101 }, (_, index) => "prod_" + index)
  const { container, service } = fixture(productIds)
  visible.mockResolvedValueOnce([{ id: "prod_0", title: "Visible", handle: "visible" }])
    .mockResolvedValueOnce([{ id: "prod_100", title: "Also visible", handle: "also-visible" }])
  service.getProductRatings.mockResolvedValueOnce({ prod_0: { average: 1, count: 1, distribution: { "1": 1 } } })
    .mockResolvedValueOnce({ prod_100: { average: 4.67, count: 300, distribution: { "4": 100, "5": 200 } } })
  expect(await getStoreReviewSummary(container, ["sc_fixture"])).toEqual({
    average: 4.65, count: 301, distribution: { "1": 1, "2": 0, "3": 0, "4": 100, "5": 200 },
  })
  expect(visible.mock.calls.map((call) => call[1].length)).toEqual([100, 1])
  expect(service.getProductRatings.mock.calls).toEqual([[["prod_0"]], [["prod_100"]]])
})

it("propagates a failed read rather than publishing an incomplete count", async () => {
  const { container } = fixture(["prod_fixture"])
  visible.mockRejectedValueOnce(new Error("Offline"))
  await expect(getStoreReviewSummary(container, ["sc_fixture"])).rejects.toThrow("Offline")
})
