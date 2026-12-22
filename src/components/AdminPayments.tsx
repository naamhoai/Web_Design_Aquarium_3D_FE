import React, { useCallback, useEffect, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { api, type ApiResult, type OrderResponseData } from '../services/api';
import { formatShippingAddress, statusLabel, vnd } from '../orders';
import { Button } from './Button';
import { toast } from './Toast';

const card: React.CSSProperties = { background: 'rgba(15, 23, 42, 0.6)', border: '1px solid rgba(255, 255, 255, 0.08)', borderRadius: '14px', padding: '16px', marginBottom: '14px' };
const muted: React.CSSProperties = { fontSize: '13px', color: '#94a3b8' };
const heading: React.CSSProperties = { fontSize: '17px', fontWeight: 700, margin: '24px 0 12px', fontFamily: 'var(--font-body)' };

/** Trang dành cho ADMIN: xác nhận tiền chuyển khoản đã về và ghi nhận hoàn tiền. */
export const AdminPayments: React.FC = () => {
  const [orders, setOrders] = useState<OrderResponseData[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [codes, setCodes] = useState<Record<string, string>>({});
  const [refundingId, setRefundingId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async () => {
    const res = await api.getTransfersToHandle();
    if (res.success && res.data) {
      setOrders(res.data);
      setError(null);
    } else {
      setError(res.message ?? 'Không tải được danh sách thanh toán.');
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const run = async (order: OrderResponseData, action: Promise<ApiResult<OrderResponseData>>, done: string) => {
    setBusyId(order.id);
    const res = await action;
    toast(res.success
      ? { kind: 'success', message: `Đơn ${order.orderNumber}: ${done}.` }
      : { kind: 'danger', message: res.message ?? 'Không cập nhật được đơn hàng.' });
    // Tải lại cả khi lỗi: có thể khách vừa hủy đơn
    await load();
    setRefundingId(null);
    setBusyId(null);
  };

  const summary = (order: OrderResponseData) => {
    const cancelledPart = order.subOrders.filter((s) => s.status === 'CANCELLED').reduce((sum, s) => sum + Number(s.subtotal) + Number(s.shippingFee), 0);
    return (
      <>
        <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: '6px 14px' }}>
          <strong style={{ fontSize: '15px' }}>{order.orderNumber}</strong>
          <strong style={{ fontSize: '17px', color: '#38bdf8' }}>{vnd(order.finalAmount)}</strong>
        </div>
        <p style={muted}>{new Date(order.createdAt).toLocaleString('vi-VN')} · {statusLabel(order.status)}</p>
        <p style={muted}>{formatShippingAddress(order.shippingAddress)}</p>
        {order.status !== 'CANCELLED' && cancelledPart > 0 && (
          <p style={{ ...muted, color: '#fbbf24' }}>Một shop đã hủy phần {vnd(cancelledPart)} của đơn này, cần trả lại khách phần đó.</p>
        )}
      </>
    );
  };

  const waiting = (orders ?? []).filter((o) => o.paymentStatus === 'PENDING');
  const refunds = (orders ?? []).filter((o) => o.paymentStatus === 'SUCCESS');

  return (
    <div className="container" style={{ minHeight: '100vh', padding: '32px 24px 64px' }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '12px' }}>
        <h1 style={{ fontSize: '26px', fontWeight: 800, fontFamily: 'var(--font-heading)' }}>Xác nhận thanh toán</h1>
        <Button variant="secondary" size="sm" iconLeft={<RefreshCw size={14} />} onClick={load}>Tải lại</Button>
      </div>

      {error && <p role="alert" style={{ color: '#fca5a5', fontSize: '14px', marginTop: '12px' }}>{error}</p>}
      {!orders && !error && <p role="status" style={{ ...muted, marginTop: '12px' }}>Đang tải…</p>}

      {orders && (
        <>
          <section aria-label="Cần hoàn tiền">
            {refunds.length > 0 && <h2 style={{ ...heading, color: '#fca5a5' }}>Cần hoàn tiền ({refunds.length})</h2>}
            {refunds.map((order) => (
              <article key={order.id} style={card}>
                {summary(order)}
                <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'flex-end', alignItems: 'center', gap: '8px', marginTop: '12px' }}>
                  {refundingId === order.id ? (
                    <>
                      <span style={{ fontSize: '13px', color: '#fca5a5' }}>Bạn đã chuyển trả khách {vnd(order.finalAmount)}?</span>
                      <Button variant="secondary" size="sm" disabled={busyId !== null} onClick={() => setRefundingId(null)}>Chưa</Button>
                      <Button size="sm" disabled={busyId !== null} loading={busyId === order.id} onClick={() => run(order, api.confirmRefund(order.id), 'đã ghi nhận hoàn tiền')}>Đã chuyển trả</Button>
                    </>
                  ) : (
                    <Button size="sm" disabled={busyId !== null} onClick={() => setRefundingId(order.id)}>Ghi nhận đã hoàn tiền</Button>
                  )}
                </div>
              </article>
            ))}
          </section>

          <section aria-label="Chờ xác nhận chuyển khoản">
            <h2 style={heading}>Chờ xác nhận chuyển khoản ({waiting.length})</h2>
            <p style={{ ...muted, marginBottom: '12px' }}>Đối chiếu sao kê: đúng số tiền và nội dung chuyển khoản là mã đơn, rồi nhập mã giao dịch của ngân hàng.</p>
            {waiting.length === 0 && <p style={{ ...muted, padding: '16px 0' }}>Không có đơn nào đang chờ.</p>}
            {waiting.map((order) => (
              <article key={order.id} style={card}>
                {summary(order)}
                <form
                  style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'flex-end', alignItems: 'flex-end', gap: '8px', marginTop: '12px' }}
                  onSubmit={(e) => {
                    e.preventDefault();
                    run(order, api.confirmPayment(order.id, (codes[order.id] ?? '').trim()), 'đã xác nhận nhận tiền');
                  }}
                >
                  <label className="field" style={{ flex: '0 1 260px' }}>
                    Mã giao dịch ngân hàng
                    <input required minLength={4} maxLength={100} value={codes[order.id] ?? ''} onChange={(e) => setCodes((prev) => ({ ...prev, [order.id]: e.target.value }))} />
                  </label>
                  <Button type="submit" size="sm" disabled={busyId !== null} loading={busyId === order.id}>Đã nhận tiền</Button>
                </form>
              </article>
            ))}
          </section>
        </>
      )}
    </div>
  );
};
