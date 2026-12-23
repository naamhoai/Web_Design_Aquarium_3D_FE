import type { OrderResponseData } from './services/api';

/** Nhãn tiếng Việt cho trạng thái đơn cha và đơn con do backend trả về. */
const STATUS_LABELS: Record<string, string> = {
  PENDING_PAYMENT: 'Chờ thanh toán',
  PAID: 'Đã thanh toán',
  PROCESSING: 'Đang chuẩn bị hàng',
  SHIPPED: 'Đang giao',
  REFUNDED: 'Đã hoàn tiền',
  PENDING: 'Chờ shop xác nhận',
  CONFIRMED: 'Shop đã xác nhận',
  PACKING: 'Đang đóng gói',
  SHIPPING: 'Đang giao',
  DELIVERED: 'Đã giao',
  COMPLETED: 'Hoàn tất',
  CANCELLED: 'Đã hủy',
  DISPUTED: 'Đang khiếu nại',
};

export const statusLabel = (status: string) => STATUS_LABELS[status] ?? status;

export const statusColor = (status: string) =>
  status === 'CANCELLED' || status === 'REFUNDED' ? '#f87171'
    : status === 'DELIVERED' || status === 'COMPLETED' ? '#34d399'
      : status === 'PENDING_PAYMENT' ? '#fbbf24' : '#38bdf8';

export const vnd = (n: number) => `${Number(n).toLocaleString('vi-VN')}₫`;

/** Đơn COD không phải trả trước nên "chờ thanh toán" sẽ gây hiểu nhầm. */
export const orderStatusLabel = (order: OrderResponseData) =>
  order.status === 'PENDING_PAYMENT' && order.paymentMethod === 'COD' ? 'Chờ xác nhận' : statusLabel(order.status);

/** Cách trả tiền và tiền đã về hay chưa, cho khách xem. */
export function paymentLabel(order: OrderResponseData): string {
  const paid = order.paymentStatus === 'SUCCESS';
  if (order.paymentMethod === 'COD') return paid ? 'COD, đã thanh toán' : 'Khi nhận hàng (COD)';
  if (order.paymentStatus === 'REFUNDED') return 'Chuyển khoản, đã hoàn tiền';
  if (!paid) return order.status === 'CANCELLED' ? 'Chuyển khoản' : 'Chuyển khoản, chờ xác nhận tiền về';
  return ['Chuyển khoản, đã nhận tiền',
    Number(order.refundedAmount) > 0 && `đã hoàn ${vnd(order.refundedAmount!)}`,
    Number(order.refundDue) > 0 && `đang chờ hoàn ${vnd(order.refundDue!)}`].filter(Boolean).join(', ');
}

export const paymentDeadline = (order: OrderResponseData) => order.paymentDueAt
  ? `Chuyển khoản trước ${new Date(order.paymentDueAt).toLocaleString('vi-VN', { dateStyle: 'short', timeStyle: 'short' })}, quá hạn đơn sẽ tự hủy.`
  : null;

/** Cùng điều kiện với OrderService.cancelOrder; server vẫn là nơi quyết định cuối cùng. */
export const canCancel = (order: OrderResponseData) =>
  ['PENDING_PAYMENT', 'PAID', 'PROCESSING'].includes(order.status)
  && order.subOrders.every((s) => ['PENDING', 'CONFIRMED', 'CANCELLED'].includes(s.status));

/** Backend trả địa chỉ dạng chuỗi JSON. */
export function formatShippingAddress(raw: string): string {
  try {
    const a = JSON.parse(raw) as Record<string, string | undefined>;
    return [a.recipientName, a.phone, a.addressLine, a.ward, a.district, a.city].filter(Boolean).join(', ');
  } catch {
    return raw;
  }
}
