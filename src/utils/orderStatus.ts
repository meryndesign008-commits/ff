import type { IconName, Order, OrderGroup, OrderShipment, RouteType, ShipmentStatus, ShippingMethod } from '@/types';

export interface StatusStep {
  status: ShipmentStatus;
  label: string;
  description: string;
  icon: IconName;
}

const STEP: Record<Exclude<ShipmentStatus, 'cancelled'>, Omit<StatusStep, 'status'>> = {
  placed: { label: 'Order placed', description: 'We have received your order', icon: 'receipt-outline' },
  confirmed: { label: 'Confirmed', description: 'The seller has confirmed your items', icon: 'checkmark-circle-outline' },
  packed: { label: 'Packed', description: 'Your items are packed and ready', icon: 'cube-outline' },
  at_origin_hub: { label: 'Received at origin hub', description: 'Checked in at the SankoBridge export hub', icon: 'business-outline' },
  in_transit: { label: 'In transit', description: 'On the way between Ghana and the UK', icon: 'airplane-outline' },
  customs: { label: 'Customs clearance', description: 'Being cleared by customs', icon: 'shield-checkmark-outline' },
  at_destination_hub: { label: 'Arrived at destination hub', description: 'Sorted for last-mile delivery', icon: 'home-outline' },
  out_for_delivery: { label: 'Out for delivery', description: 'Your courier is on the way', icon: 'bicycle-outline' },
  delivered: { label: 'Delivered', description: 'Handed over at your address', icon: 'gift-outline' },
  ready_for_pickup: { label: 'Ready for pickup', description: 'Bring your order number and ID', icon: 'storefront-outline' },
  collected: { label: 'Collected', description: 'Picked up - enjoy!', icon: 'bag-check-outline' },
};

const FLOWS: Record<'international' | 'local_delivery' | 'pickup', Exclude<ShipmentStatus, 'cancelled'>[]> = {
  international: ['placed', 'confirmed', 'at_origin_hub', 'in_transit', 'customs', 'at_destination_hub', 'out_for_delivery', 'delivered'],
  local_delivery: ['placed', 'confirmed', 'packed', 'out_for_delivery', 'delivered'],
  pickup: ['placed', 'confirmed', 'packed', 'ready_for_pickup', 'collected'],
};

export function statusFlow(routeType: RouteType, method: ShippingMethod): StatusStep[] {
  const key = routeType === 'international' ? 'international' : method === 'pickup' ? 'pickup' : 'local_delivery';
  return FLOWS[key].map((status) => ({ status, ...STEP[status] }));
}

export function statusLabel(status: ShipmentStatus): string {
  return status === 'cancelled' ? 'Cancelled' : STEP[status].label;
}

export function statusIcon(status: ShipmentStatus): IconName {
  return status === 'cancelled' ? 'close-circle-outline' : STEP[status].icon;
}

export const isTerminal = (status: ShipmentStatus): boolean =>
  status === 'delivered' || status === 'collected' || status === 'cancelled';

export const isFulfilled = (status: ShipmentStatus): boolean => status === 'delivered' || status === 'collected';

export function nextStatus(shipment: Pick<OrderShipment, 'routeType' | 'method' | 'status'>): ShipmentStatus | undefined {
  if (isTerminal(shipment.status)) return undefined;
  const flow = statusFlow(shipment.routeType, shipment.method);
  const index = flow.findIndex((s) => s.status === shipment.status);
  return flow[index + 1]?.status;
}

/** 0..1 progress along the shipment's own flow. */
export function shipmentProgress(shipment: Pick<OrderShipment, 'routeType' | 'method' | 'status'>): number {
  if (shipment.status === 'cancelled') return 0;
  const flow = statusFlow(shipment.routeType, shipment.method);
  const index = flow.findIndex((s) => s.status === shipment.status);
  return flow.length > 1 ? Math.max(index, 0) / (flow.length - 1) : 0;
}

const CANCELLABLE: ShipmentStatus[] = ['placed', 'confirmed'];

export function canCancelOrder(order: Order): boolean {
  return !order.cancelledAt && order.shipments.every((s) => CANCELLABLE.includes(s.status));
}

export function canReturnOrder(order: Order): boolean {
  return !order.cancelledAt && !order.returnRequest && order.shipments.every((s) => isFulfilled(s.status));
}

export function orderGroup(order: Order): OrderGroup {
  if (order.returnRequest) return 'returns';
  if (order.cancelledAt) return 'cancelled';
  if (order.shipments.every((s) => isFulfilled(s.status))) return 'completed';
  return 'active';
}

export function orderHeadline(order: Order): string {
  if (order.returnRequest) {
    return { requested: 'Return requested', approved: 'Return approved', refunded: 'Refunded' }[order.returnRequest.status];
  }
  if (order.cancelledAt) return 'Cancelled';
  if (order.shipments.length === 1) return statusLabel(order.shipments[0].status);
  const done = order.shipments.filter((s) => isFulfilled(s.status)).length;
  return done === order.shipments.length ? 'Delivered' : `${done} of ${order.shipments.length} shipments delivered`;
}
