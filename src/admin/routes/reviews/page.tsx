import { defineRouteConfig } from "@medusajs/admin-sdk"
import { ChatBubbleLeftRight } from "@medusajs/icons"
import {
  Button, Container, DataTable, Drawer, Heading, Input, Select, StatusBadge, Text,
  createDataTableColumnHelper, createDataTableCommandHelper, toast, useDataTable,
  type DataTablePaginationState, type DataTableRowSelectionState,
} from "@medusajs/ui"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useMemo, useState } from "react"
import { Link } from "react-router-dom"
import { sdk } from "../../lib/sdk"

type Review = {
  id: string; title: string | null; content: string; display_name: string; rating: number;
  verified: boolean; verification_basis: string; source: string; moderation_reason: string | null;
  status: "pending" | "approved" | "rejected"; reviewed_at: string;
  product: { id: string; title: string } | null;
}
const columnHelper = createDataTableColumnHelper<Review>()
const commandHelper = createDataTableCommandHelper()

const ReviewsPage = () => {
  const [status, setStatus] = useState("pending")
  const [pagination, setPagination] = useState<DataTablePaginationState>({ pageIndex: 0, pageSize: 20 })
  const [selection, setSelection] = useState<DataTableRowSelectionState>({})
  const [detail, setDetail] = useState<Review | null>(null)
  const [reason, setReason] = useState("")
  const queryClient = useQueryClient()
  const access = useQuery({
    queryKey: ["staff-access", "me"],
    retry: false,
    queryFn: async () => {
      try {
        return await sdk.client.fetch<{ access: { administrator: boolean; disabled: boolean; permissions: string[] } }>("/admin/staff-access/me")
      } catch {
        return { access: { administrator: true, disabled: false, permissions: [] } }
      }
    },
  })
  const manage = !access.data || (!access.data.access.disabled && (access.data.access.administrator || access.data.access.permissions.includes("catalog.manage")))
  const reviews = useQuery({
    queryKey: ["product-reviews", status, pagination.pageIndex, pagination.pageSize],
    queryFn: () => sdk.client.fetch<{ reviews: Review[]; count: number }>("/admin/reviews", {
      query: { ...(status === "all" ? {} : { status }), limit: pagination.pageSize, offset: pagination.pageIndex * pagination.pageSize },
    }),
  })
  const moderation = useMutation({
    mutationFn: (input: { ids: string[]; status: "approved" | "rejected" }) => sdk.client.fetch("/admin/reviews/status", {
      method: "POST", body: { ...input, reason },
    }),
    onSuccess: async () => {
      setSelection({})
      setDetail(null)
      setReason("")
      await queryClient.invalidateQueries({ queryKey: ["product-reviews"] })
      toast.success("Reviews updated")
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : "Could not update reviews."),
  })
  const columns = useMemo(() => [
    ...(manage ? [columnHelper.select()] : []),
    columnHelper.accessor("title", {
      header: "Review",
      cell: ({ row }) => <Button variant="transparent" size="small" onClick={() => setDetail(row.original)} className="max-w-64 justify-start text-left">
        <Text size="small" className="truncate">{row.original.title || row.original.content}</Text>
      </Button>,
    }),
    columnHelper.accessor("product", {
      header: "Product",
      cell: ({ row }) => row.original.product
        ? <Link to={`/products/${row.original.product.id}`} className="text-ui-fg-interactive"><Text size="small">{row.original.product.title}</Text></Link>
        : <Text size="small">Unmapped product</Text>,
    }),
    columnHelper.accessor("rating", { header: "Rating", cell: ({ getValue }) => <Text size="small">{getValue()} / 5</Text> }),
    columnHelper.accessor("status", {
      header: "Status",
      cell: ({ getValue }) => <StatusBadge color={getValue() === "approved" ? "green" : getValue() === "rejected" ? "red" : "grey"}>{getValue()}</StatusBadge>,
    }),
    columnHelper.accessor("reviewed_at", { header: "Date", cell: ({ getValue }) => <Text size="small">{new Date(getValue()).toLocaleDateString("en-GB")}</Text> }),
  ], [manage])
  const commands = manage && !moderation.isPending ? (["approved", "rejected"] as const).map((nextStatus) => commandHelper.command({
    label: nextStatus === "approved" ? "Approve" : "Reject",
    shortcut: nextStatus === "approved" ? "A" : "R",
    action: async (selected: Record<string, boolean>) => {
      const visibleIds = new Set(reviews.data?.reviews.map((review) => review.id))
      const ids = Object.keys(selected).filter((id) => selected[id] && visibleIds.has(id))
      if (!ids.length) return
      if (nextStatus === "rejected" && !reason.trim()) {
        toast.error("Enter a rejection reason above the table.")
        return
      }
      await moderation.mutateAsync({ ids, status: nextStatus })
    },
  })) : []
  const table = useDataTable({
    data: reviews.data?.reviews || [], columns, getRowId: (review) => review.id,
    rowCount: reviews.data?.count || 0, isLoading: reviews.isLoading,
    pagination: { state: pagination, onPaginationChange: (value) => { setPagination(value); setSelection({}) } },
    rowSelection: { state: selection, onRowSelectionChange: setSelection },
    commands,
  })
  return <Container className="p-0">
    <div className="flex flex-wrap items-center justify-between gap-4 px-6 py-4">
      <div><Heading>Product reviews</Heading><Text size="small" className="text-ui-fg-subtle">Read and moderate customer feedback.</Text></div>
      <Select value={status} onValueChange={(value) => { setStatus(value); setPagination({ ...pagination, pageIndex: 0 }); setSelection({}) }}>
        <Select.Trigger className="w-40" aria-label="Review status"><Select.Value /></Select.Trigger>
        <Select.Content>{["pending", "approved", "rejected", "all"].map((value) => <Select.Item key={value} value={value}>{value.charAt(0).toUpperCase() + value.slice(1)}</Select.Item>)}</Select.Content>
      </Select>
    </div>
    {reviews.isError ? <div role="alert" className="px-6 py-4"><Text>Reviews could not be loaded. Check that the module is enabled.</Text><Button size="small" variant="secondary" onClick={() => reviews.refetch()}>Retry</Button></div> : <>
      {manage && Object.values(selection).some(Boolean) && <div className="px-6 py-4">
        <Input aria-label="Rejection reason" placeholder="Reason required when rejecting selected reviews" maxLength={500} value={reason} onChange={(event) => setReason(event.target.value)} disabled={moderation.isPending} />
        {moderation.isPending && <Text size="small" role="status">Updating reviews…</Text>}
      </div>}
      <DataTable instance={table}><DataTable.Table /><DataTable.Pagination />{commands.length > 0 && <DataTable.CommandBar selectedLabel={(count) => `${count} selected`} />}</DataTable>
    </>}
    <Drawer open={Boolean(detail)} onOpenChange={(open) => { if (!open) setDetail(null) }}>
      <Drawer.Content>
        <Drawer.Header><Drawer.Title>Review details</Drawer.Title></Drawer.Header>
        <Drawer.Body className="space-y-4">
          {detail && <>
            <Text weight="plus">{detail.title || "Product review"}</Text>
            <Text size="small">{detail.display_name} · {detail.rating} / 5 · {new Date(detail.reviewed_at).toLocaleDateString("en-GB")}</Text>
            <Text className="whitespace-pre-wrap break-words">{detail.content}</Text>
            <Text size="small">Verification: {detail.verification_basis === "customer_email" ? "Customer email match" : detail.verification_basis === "source" ? "Preserved from source" : "Unverified"}</Text>
            <Text size="small">Source: {detail.source}</Text>
            {detail.moderation_reason && <Text size="small">Moderation reason: {detail.moderation_reason}</Text>}
            {manage && <Input aria-label="Rejection reason" placeholder="Reason required for rejection" value={reason} maxLength={500} onChange={(event) => setReason(event.target.value)} />}
          </>}
        </Drawer.Body>
        <Drawer.Footer>{manage && detail && <>
          <Button size="small" variant="secondary" disabled={moderation.isPending || !reason.trim()} onClick={() => moderation.mutate({ ids: [detail.id], status: "rejected" })}>Reject</Button>
          <Button size="small" isLoading={moderation.isPending} disabled={moderation.isPending} onClick={() => moderation.mutate({ ids: [detail.id], status: "approved" })}>Approve</Button>
        </>}</Drawer.Footer>
      </Drawer.Content>
    </Drawer>
  </Container>
}

export const config = defineRouteConfig({ label: "Reviews", icon: ChatBubbleLeftRight, nested: "/products" })
export default ReviewsPage
