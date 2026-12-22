import React, { useCallback, useEffect, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { api, type SupplierOrder } from '../services/api';
import { formatShippingAddress, statusColor, statusLabel, vnd } from '../orders';
import { Button } from './Button';
import { Segmented } from './Segmented';
import { toast } from './Toast';

/** Bước kế tiếp shop được làm; trùng với SUPPLIER_TRANSITIONS ở OrderService. */
const NEXT_STEP: Record<string, { status: string; label: string }> = {
  PENDING: { status: 'CONFIRMED', label: 'Xác nhận đơn' },
  CONFIRMED: { status: 'PACKING', label: 'Bắt đầu đóng gói' },
  PACKING: { status: 'SHIPPING', label: 'Đã bàn giao vận chuyển' },
  SHIPPING: { status: 'DELIVERED', label: 'Đã giao xong' },
};
const CANCELLABLE = ['PENDING', 'CONFIRMED'];

type Filter = 'ALL' | 'PENDING' | 'PREPARING' | 'SHIPPING' | 'CLOSED';
const FILTERS: { value: Filter; label: string; statuses?: string[] }[] = [
  { value: 'ALL', label: 'Tất cả' },
  { value: 'PENDING', label: 'Chờ xác nhận', statuses: ['PENDING'] },
  { value: 'PREPARING', label: 'Đang chuẩn bị', statuses: ['CONFIRMED', 'PACKING'] },
  { value: 'SHIPPING', label: 'Đang giao', statuses: ['SHIPPING'] },
  { value: 'CLOSED', label: 'Đã xong', statuses: ['DELIVERED', 'COMPLETED', 'CANCELLED', 'DISPUTED'] },
];

const row: React.CSSProperties = { display: 'flex', justifyContent: 'space-between', gap: '12px', fontSize: '13px', color: '#cbd5e1', padding: '3px 0' };
const divider: React.CSSProperties = { borderTop: '1px solid rgba(255, 255, 255, 0.08)', marginTop: '10px', paddingTop: '10px' };

function paymentNote(order: SupplierOrder): string {
  if (order.paymentMethod === 'COD' && order.paymentStatus === 'SUCCESS') return 'COD, đã thu tiền';
  if (order.paymentMethod === 'COD') return `Thu hộ khi giao: ${vnd(Number(order.subtotal) + Number(order.shippingFee))}`;
  if (order.paymentStatus === 'REFUNDED') return 'Chuyển khoản, đã hoàn tiền';
  return order.paymentStatus === 'SUCCESS' ? 'Chuyển khoản, đã thanh toán' : 'Chuyển khoản, chưa xác nhận đã nhận tiền';
}

export const SupplierOrders: React.FC = () => {
  const [orders, setOrders] = useState<SupplierOrder[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<Filter>('ALL');
  const [confirmingId, setConfirmingId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async () => {
    const res = await api.getSupplierOrders();
    if (res.success && res.data) {
      setOrders(res.data);
      setError(null);
    } else {
      setError(res.message ?? 'Không tải được đơn hàng.');
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const changeStatus = async (order: SupplierOrder, status: string) => {
    setBusyId(order.id);
    const res = await api.updateSupplierOrderStatus(order.id, status);
    if (res.success) {
      toast({ kind: 'success', message: `Đơn ${order.orderNumber}: ${statusLabel(status)}.` });
    } else {
      toast({ kind: 'danger', message: res.message ?? 'Không cập nhật được đơn hàng.' });
    }
    // Tải lại cả khi lỗi: thường là do khách vừa hủy, trạng thái trên màn hình đã cũ
    await load();
    setConfirmingId(null);
    setBusyId(null);
  };

  const matching = (statuses?: string[]) => (orders ?? []).filter((o) => !statuses || statuses.includes(o.status));
  const visible = matching(FILTERS.find((f) => f.value === filter)?.statuses);

  return (
    <section aria-label="Đơn hàng của shop">
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '12px', justifyContent: 'space-between', marginBottom: '16px' }}>
        <div style={{ overflowX: 'auto', maxWidth: '100%' }}>
          <Segmented
            ariaLabel="Lọc đơn hàng"
            value={filter}
            onChange={setFilter}
            options={FILTERS.map((f) => ({ value: f.value, label: `${f.label} (${matching(f.statuses).length})` }))}
          />
        </div>
        <Button variant="secondary" size="sm" iconLeft={<RefreshCw size={14} />} onClick={load}>Tải lại</Button>
      </div>

      {error && <p role="alert" style={{ color: '#fca5a5', fontSize: '14px', marginBottom: '12px' }}>{error}</p>}
      {!orders && !error && <p role="status" style={{ color: '#94a3b8', fontSize: '14px' }}>Đang tải đơn hàng…</p>}
      {orders && visible.length === 0 && <p style={{ color: '#94a3b8', fontSize: '14px', padding: '32px 0' }}>Không có đơn hàng nào.</p>}

      <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
        {visible.map((order) => {
          const next = NEXT_STEP[order.status];
          const busy = busyId === order.id;
          const waitingForMoney = next?.status === 'SHIPPING' && order.paymentMethod !== 'COD' && order.paymentStatus !== 'SUCCESS';
          return (
            <article key={order.id} style={{ background: 'rgba(15, 23, 42, 0.6)', border: '1px solid rgba(255, 255, 255, 0.08)', borderRadius: '14px', padding: '16px' }}>
              <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: '6px 14px' }}>
                <span>
                  <strong style={{ fontSize: '15px' }}>{order.orderNumber}</strong>
                  <span style={{ display: 'block', fontSize: '12px', color: '#94a3b8' }}>{order.createdAt && new Date(order.createdAt).toLocaleString('vi-VN')}</span>
                </span>
                <strong style={{ fontSize: '13px', color: statusColor(order.status) }}>{statusLabel(order.status)}</strong>
              </div>

              <div style={divider}>
                {order.items.map((item) => (
                  <div key={item.id} style={row}>
                    <span>
                      {item.productName} ({item.variantName}) x{item.quantity}
                      <span style={{ display: 'block', fontSize: '12px', color: '#94a3b8' }}>
                        {[item.sku, item.isLivestock && 'Sinh vật sống', item.isFragileGlass && 'Hàng dễ vỡ'].filter(Boolean).join(' · ')}
                      </span>
                    </span>
                    <span style={{ whiteSpace: 'nowrap' }}>{vnd(item.subtotal)}</span>
                  </div>
                ))}
              </div>

              <div style={divider}>
                <div style={row}><span style={{ whiteSpace: 'nowrap' }}>Giao đến</span><span style={{ textAlign: 'right' }}>{formatShippingAddress(order.shippingAddress)}</span></div>
                {order.customerNotes && <div style={row}><span style={{ whiteSpace: 'nowrap' }}>Khách ghi chú</span><span style={{ textAlign: 'right' }}>{order.customerNotes}</span></div>}
                <div style={row}><span style={{ whiteSpace: 'nowrap' }}>Thanh toán</span><span style={{ textAlign: 'right' }}>{paymentNote(order)}</span></div>
                <div style={row}><span>Phí vận chuyển</span><span>{vnd(order.shippingFee)}</span></div>
                <div style={row}><span>Hoa hồng sàn</span><span>−{vnd(order.commissionAmount)}</span></div>
                <div style={{ ...row, fontWeight: 700, color: '#f8fafc' }}><span>Shop nhận</span><span>{vnd(order.payoutAmount)}</span></div>
              </div>

              {next && (
                <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'flex-end', alignItems: 'center', gap: '8px', marginTop: '12px' }}>
                  {confirmingId === order.id ? (
                    <>
                      <span style={{ fontSize: '13px', color: '#fca5a5' }}>Hủy đơn này? Không thể hoàn tác.</span>
                      <Button variant="secondary" size="sm" disabled={busyId !== null} onClick={() => setConfirmingId(null)}>Giữ đơn</Button>
                      <Button variant="danger" size="sm" disabled={busyId !== null} loading={busy} onClick={() => changeStatus(order, 'CANCELLED')}>Xác nhận hủy</Button>
                    </>
                  ) : (
                    <>
                      {CANCELLABLE.includes(order.status) && (
                        <Button variant="danger" size="sm" disabled={busyId !== null} onClick={() => setConfirmingId(order.id)}>Hủy đơn</Button>
                      )}
                      {waitingForMoney && <span style={{ fontSize: '13px', color: '#fbbf24' }}>Chờ sàn xác nhận đã nhận tiền rồi mới giao</span>}
                      <Button size="sm" disabled={busyId !== null || waitingForMoney} loading={busy} onClick={() => changeStatus(order, next.status)}>{next.label}</Button>
                    </>
                  )}
                </div>
              )}
            </article>
          );
        })}
      </div>
    </section>
  );
};
