export const isWon = lead => Boolean(lead.wonDate) || ["won", "closed won", "order won"].includes(String(lead.status).toLowerCase());

export function summarizeSales(leads, collection) {
  const orders = leads
    .filter(lead => isWon(lead) && (collection === "__all__" || lead.brands?.includes(collection)))
    .sort((first, second) => (second.wonDate || "").localeCompare(first.wonDate || ""));
  const valuedOrders = orders.filter(order => Number.isFinite(order.dealValue));
  const quantifiedOrders = orders.filter(order => Number.isFinite(order.quantity));

  return {
    orders,
    value: valuedOrders.reduce((total, order) => total + order.dealValue, 0),
    missingValues: orders.length - valuedOrders.length,
    quantity: quantifiedOrders.reduce((total, order) => total + order.quantity, 0),
    missingQuantities: orders.length - quantifiedOrders.length
  };
}
