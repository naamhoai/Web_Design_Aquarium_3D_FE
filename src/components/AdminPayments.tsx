import React, { useCallback, useEffect, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { api, type ApiResult, type OrderResponseData } from '../services/api';
import { formatShippingAddress, statusLabel, vnd } from '../orders';
import { Button } from './Button';
import { CancelInProgress } from './CancelInProgress';
import { ClaimInbox } from './ClaimInbox';
import { toast } from './Toast';

const card: React.CSSProperties = { background: 'rgba(15, 23, 42, 0.6)', border: '1px solid rgba(255, 255, 255, 0.08)', borderRadius: '14px', padding: '16px', marginBottom: '14px' };
const muted: React.CSSProperties = { fontSize: '13px', color: '#94a3b8' };
const heading: React.CSSProperties = { fontSize: '17px', fontWeight: 700, margin: '24px 0 12px', fontFamily: 'var(--font-body)' };

const SHIPPED = ['SHIPPING', 'DELIVERED', 'COMPLETED', 'DISPUTED'];

/** Trang dành cho ADMIN: xác nhận tiền chuyển khoản đã về, gỡ xác nhận nhầm và ghi nhận hoàn tiền. */
export const AdminPayments: React.FC = () => {
  const [orders, setOrders] = useState<OrderResponseData[] | null>(null);
  const [confirmed, setConfirmed] = useState<OrderResponseData[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [codes, setCodes] = useState<Record<string, string>>({});
  /** Nút đang chờ bấm lần hai: "refund:<id>" hoặc "void:<id>". */
  const [asking, setAsking] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async () => {
    const [todo, done] = await Promise.all([api.getTransfersToHandle(), api.getConfirmedTransfers()]);
    if (todo.success && todo.data && done.success && done.data) {
      setOrders(todo.data);
      setConfirmed(done.data);
      setError(null);
    } else {
      setError((todo.success ? done.message : todo.message) ?? 'Không tải được danh sách thanh toán.');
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
    setAsking(null);
    setBusyId(null);
  };

  const summary = (order: OrderResponseData, amount = order.finalAmount) => {
    const cancelledPart = order.subOrders.filter((s) => s.status === 'CANCELLED').reduce((sum, s) => sum + Number(s.subtotal) + Number(s.shippingFee), 0);
    return (
      <>
        <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: '6px 14px' }}>
          <strong style={{ fontSize: '15px' }}>{order.orderNumber}</strong>
          <strong style={{ fontSize: '17px', color: '#38bdf8' }}>{vnd(amount)}</strong>
        </div>
        <p style={muted}>{new Date(order.createdAt).toLocaleString('vi-VN')} · {statusLabel(order.status)}</p>
        <p style={muted}>{formatShippingAddress(order.shippingAddress)}</p>
        {order.paymentStatus === 'PENDING' && order.status !== 'CANCELLED' && cancelledPart > 0 && (
          <p style={{ ...muted, color: '#fbbf24' }}>Một shop đã hủy phần {vnd(cancelledPart)}. Khách chuyển đủ tiền thì sau khi xác nhận, phần này sẽ vào mục cần hoàn.</p>
        )}
      </>
    );
  };

  const confirmForm = (order: OrderResponseData) => (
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
  );

  const waiting = (orders ?? []).filter((o) => o.paymentStatus === 'PENDING' && o.status !== 'CANCELLED');
  const cancelled = (orders ?? []).filter((o) => o.paymentStatus === 'PENDING' && o.status === 'CANCELLED');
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
                {summary(order, order.refundDue!)}
                {order.status !== 'CANCELLED' && <p style={muted}>Chỉ hoàn phần shop đã hủy, các shop khác vẫn giao.</p>}
                <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'flex-end', alignItems: 'center', gap: '8px', marginTop: '12px' }}>
                  {asking === `refund:${order.id}` ? (
                    <>
                      <span style={{ fontSize: '13px', color: '#fca5a5' }}>Bạn đã chuyển trả khách {vnd(order.refundDue!)}?</span>
                      <Button variant="secondary" size="sm" disabled={busyId !== null} onClick={() => setAsking(null)}>Chưa</Button>
                      <Button size="sm" disabled={busyId !== null} loading={busyId === order.id} onClick={() => run(order, api.confirmRefund(order.id, order.refundDue!), 'đã ghi nhận hoàn tiền')}>Đã chuyển trả</Button>
                    </>
                  ) : (
                    <Button size="sm" disabled={busyId !== null} onClick={() => setAsking(`refund:${order.id}`)}>Ghi nhận đã hoàn tiền</Button>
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
                {order.paymentDueAt && <p style={{ ...muted, color: '#fbbf24' }}>Tự hủy lúc {new Date(order.paymentDueAt).toLocaleString('vi-VN')} nếu chưa xác nhận tiền.</p>}
                {confirmForm(order)}
              </article>
            ))}
          </section>

          {cancelled.length > 0 && (
            <details>
              <summary style={{ ...heading, cursor: 'pointer' }}>Đơn đã hủy, chưa nhận tiền ({cancelled.length})</summary>
              <p style={{ ...muted, marginBottom: '12px' }}>Tiền của đơn đã hủy về muộn thì nhập mã giao dịch ở đây, đơn sẽ vào mục cần hoàn.</p>
              {cancelled.map((order) => (
                <article key={order.id} style={card}>
                  {summary(order)}
                  {confirmForm(order)}
                </article>
              ))}
            </details>
          )}

          {confirmed.length > 0 && (
            <section aria-label="Đã xác nhận gần đây">
              <h2 style={heading}>Đã xác nhận gần đây ({confirmed.length})</h2>
              {confirmed.map((order) => (
                <article key={order.id} style={card}>
                  {summary(order)}
                  <p style={muted}>Mã giao dịch: {order.bankTransactionCode}</p>
                  {!(Number(order.refundedAmount) > 0) && (
                    <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'flex-end', alignItems: 'center', gap: '8px', marginTop: '12px' }}>
                      {asking === `void:${order.id}` ? (
                        <>
                          <span style={{ fontSize: '13px', color: '#fca5a5' }}>
                            Đưa đơn về chờ tiền?{order.subOrders.some((s) => SHIPPED.includes(s.status)) && ' Hàng đã giao đi, gỡ xác nhận không lấy lại được hàng.'}
                          </span>
                          <Button variant="secondary" size="sm" disabled={busyId !== null} onClick={() => setAsking(null)}>Giữ nguyên</Button>
                          <Button variant="danger" size="sm" disabled={busyId !== null} loading={busyId === order.id} onClick={() => run(order, api.voidPayment(order.id), 'đã gỡ xác nhận')}>Gỡ xác nhận</Button>
                        </>
                      ) : (
                        <Button variant="secondary" size="sm" disabled={busyId !== null} onClick={() => setAsking(`void:${order.id}`)}>Xác nhận nhầm</Button>
                      )}
                    </div>
                  )}
                </article>
              ))}
            </section>
          )}
        </>
      )}

      <div style={{ marginTop: '32px' }}><CancelInProgress onCancelled={load} /></div>
      <div style={{ marginTop: '32px' }}><ClaimInbox admin /></div>
    </div>
  );
};
