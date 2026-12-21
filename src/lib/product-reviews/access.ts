import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, MedusaError } from "@medusajs/framework/utils"

type OptionalStaffAccessService = {
  getAccessForUser?: (userId: string) => Promise<{
    administrator?: boolean
    owner?: boolean
    disabled?: boolean
    permissions?: string[]
  }>
}

/**
 * Enforces `catalog.manage` if `@hollowpoint/medusa-plugin-staff-permissions`
 * (module key `staffAccess`) is installed in the host container. Otherwise,
 * requires a valid authenticated Admin actor ID.
 */
export async function assertReviewManager(container: MedusaContainer, actorId: string) {
  if (!actorId) {
    throw new MedusaError(MedusaError.Types.UNAUTHORIZED, "Admin authentication is required.")
  }

  let staffAccessService: OptionalStaffAccessService | null = null
  try {
    staffAccessService = container.resolve<OptionalStaffAccessService>("staffAccess")
  } catch {
    staffAccessService = null
  }

  if (!staffAccessService?.getAccessForUser) {
    return
  }

  const access = await staffAccessService.getAccessForUser(actorId)
  const allowed =
    !access.disabled &&
    (Boolean(access.owner) ||
      Boolean(access.administrator) ||
      (access.permissions ?? []).includes("catalog.manage"))

  if (!allowed) {
    throw new MedusaError(MedusaError.Types.FORBIDDEN, "Catalogue management permission is required.")
  }
}

export async function visibleReviewProducts(container: MedusaContainer, productIds: string[], salesChannelIds: string[]) {
  if (!productIds.length || !salesChannelIds.length) return []
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data: products } = await query.graph({
    entity: "product",
    fields: ["id", "title", "handle", "sales_channels.id"],
    filters: { id: productIds, status: "published" },
    pagination: { take: productIds.length },
  })
  return products.filter((product) => product.sales_channels?.some((channel) => channel && salesChannelIds.includes(channel.id)))
    .map(({ id, title, handle }) => ({ id, title, handle }))
}
