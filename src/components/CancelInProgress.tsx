import React, { useState } from 'react';
import { api, type OrderResponseData, type SubOrderResponse } from '../services/api';
import { formatShippingAddress, orderStatusLabel, paymentLabel, statusLabel, vnd } from '../orders';
import { Button } from './Button';
import { toast } from './Toast';

const muted: React.CSSProperties = { fontSize: '13px', color: '#94a3b8' };
/** Các trạng thái admin được hủy; server vẫn là nơi quyết định cuối cùng. */
const CANCELLABLE = ['PENDING', 'CONFIRMED', 'PACKING', 'SHIPPING'];

/** Admin hủy phần hàng của một shop khi shop không giao được hoặc khách không nhận. */
export const CancelInProgress: React.FC<{ onCancelled: () => void }> = ({ onCancelled }) => {
  const [code, setCode] = useState('');
  const [order, setOrder] = useState<OrderResponseData | null>(null);
  const [error, setError] = useState<string | null>(null);
  /** Đơn con đang chờ bấm lần hai. */
  const [askingId, setAskingId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const find = async (orderNumber: string) => {
    setBusy(true);
    const res = await api.getOrderByNumber(orderNumber);
    setOrder(res.success && res.data ? res.data : null);
    setError(res.success ? null : res.message ?? 'Không tìm thấy đơn hàng.');
    setAskingId(null);
    setBusy(false);
  };

  const cancel = async (current: OrderResponseData, sub: SubOrderResponse) => {
    setBusy(true);
    const res = await api.updateSupplierOrderStatus(sub.id, 'CANCELLED');
    toast(res.success
      ? { kind: 'success', message: `Đơn ${current.orderNumber}: đã hủy phần của ${sub.storeName}.` }
      : { kind: 'danger', message: res.message ?? 'Không hủy được đơn hàng.' });
    // Tải lại cả khi lỗi: trạng thái trên màn hình có thể đã cũ
    await find(current.orderNumber);
    onCancelled();
  };

  return (
    <section aria-label="Hủy đơn đang xử lý">
      <h2 style={{ fontSize: '17px', fontWeight: 700, margin: '0 0 12px', fontFamily: 'var(--font-body)' }}>Hủy đơn đang xử lý</h2>
      <p style={{ ...muted, marginBottom: '12px' }}>Dùng khi shop không giao được hoặc khách không nhận hàng.</p>
      <form
        style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'flex-end', gap: '8px' }}
        onSubmit={(e) => { e.preventDefault(); find(code.trim().toUpperCase()); }}
      >
        <label className="field" style={{ flex: '0 1 260px' }}>
          Mã đơn
          <input required maxLength={30} placeholder="ORD-…" value={code} onChange={(e) => setCode(e.target.value)} />
        </label>
        <Button type="submit" variant="secondary" size="sm" disabled={busy}>Tìm đơn</Button>
      </form>
      {error && <p role="alert" style={{ color: '#fca5a5', fontSize: '14px', marginTop: '12px' }}>{error}</p>}

      {order && (
        <article style={{ background: 'rgba(15, 23, 42, 0.6)', border: '1px solid rgba(255, 255, 255, 0.08)', borderRadius: '14px', padding: '16px', marginTop: '14px' }}>
          <strong style={{ fontSize: '15px' }}>{order.orderNumber}</strong>
          <p style={muted}>{orderStatusLabel(order)} · {paymentLabel(order)}</p>
          <p style={muted}>{formatShippingAddress(order.shippingAddress)}</p>
          {order.subOrders.map((sub) => (
            <div key={sub.id} style={{ borderTop: '1px solid rgba(255, 255, 255, 0.08)', marginTop: '12px', paddingTop: '12px' }}>
              <p style={{ fontSize: '14px' }}>{sub.storeName}: {statusLabel(sub.status)}, {vnd(Number(sub.subtotal) + Number(sub.shippingFee))}</p>
              <p style={muted}>{sub.items.map((item) => `${item.productName} x${item.quantity}`).join(', ')}</p>
              {CANCELLABLE.includes(sub.status) && (
                <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'flex-end', alignItems: 'center', gap: '8px', marginTop: '12px' }}>
                  {askingId === sub.id ? (
                    <>
                      <span style={{ fontSize: '13px', color: '#fca5a5' }}>
                        Hủy phần của {sub.storeName}? Không thể hoàn tác.{sub.status === 'SHIPPING' && ' Kho không tự cộng lại, shop nhập lại khi hàng về.'}
                      </span>
                      <Button variant="secondary" size="sm" disabled={busy} onClick={() => setAskingId(null)}>Giữ đơn</Button>
                      <Button variant="danger" size="sm" disabled={busy} loading={busy} onClick={() => cancel(order, sub)}>Xác nhận hủy</Button>
                    </>
                  ) : (
                    <Button variant="danger" size="sm" disabled={busy} onClick={() => setAskingId(sub.id)}>Hủy phần này</Button>
                  )}
                </div>
              )}
            </div>
          ))}
        </article>
      )}
    </section>
  );
};
