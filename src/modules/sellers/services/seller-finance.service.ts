import type { ObjectId } from "mongodb";

import { orders } from "../../orders/services/order.service.ts";

export interface SellerSaleLine {
  orderNumber: string;
  productId: string;
  productName: string;
  purchaseDate: string | null;
  quantity: number;
  grossSale: number;
  commission: number;
  netEarnings: number;
}

/**
 * Loads immutable sale lines for one seller from verified paid orders only.
 * Multi-seller orders contribute only the items whose sellerId matches.
 */
async function loadPaidSellerSales(sellerId: ObjectId) {
  const paidOrders = await orders
    .find({ status: "paid", "items.sellerId": sellerId })
    .sort({ paidAt: -1, createdAt: -1 })
    .toArray();

  const history: SellerSaleLine[] = paidOrders.flatMap((order) =>
    order.items
      .filter((item) => item.sellerId.equals(sellerId))
      .map((item) => ({
        orderNumber: order.orderNumber,
        productId: item.productId.toHexString(),
        productName: item.productName,
        purchaseDate: order.paidAt ? order.paidAt.toISOString() : null,
        quantity: item.quantity,
        grossSale: item.lineTotal,
        commission: item.commissionAmount,
        netEarnings: item.sellerNetAmount,
      })),
  );

  let grossSales = 0;
  let platformCommission = 0;
  let netEarnings = 0;

  for (const line of history) {
    grossSales += line.grossSale;
    platformCommission += line.commission;
    netEarnings += line.netEarnings;
  }

  return {
    history,
    paidOrderCount: paidOrders.length,
    grossSales,
    platformCommission,
    netEarnings,
  };
}

export async function listSellerSales(
  sellerId: ObjectId,
): Promise<SellerSaleLine[]> {
  const result = await loadPaidSellerSales(sellerId);
  return result.history;
}

export async function getSellerEarnings(sellerId: ObjectId) {
  const result = await loadPaidSellerSales(sellerId);

  return {
    summary: {
      grossSales: result.grossSales,
      platformCommission: result.platformCommission,
      netEarnings: result.netEarnings,
      paidOrderCount: result.paidOrderCount,
      paidItemCount: result.history.length,
    },
    history: result.history,
  };
}
