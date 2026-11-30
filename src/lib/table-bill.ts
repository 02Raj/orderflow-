export function tableBillVersion(orders: readonly {
  id: string; status: string; totalMinor: number; paidMinor: number; updatedAt: string;
}[]) {
  return orders.map((order) => [order.id, order.status, order.totalMinor, order.paidMinor, new Date(order.updatedAt).toISOString()].join(':')).sort().join(',');
}
