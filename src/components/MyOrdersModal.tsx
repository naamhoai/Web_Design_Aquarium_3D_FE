import React, { useCallback, useEffect, useState } from 'react';
import { AlertCircle, Loader2, Package, QrCode } from 'lucide-react';
import { api, type Claim, type OrderResponseData } from '../services/api';
import { canCancel, claimStatusLabel, formatShippingAddress, isDelivered, orderStatusLabel, paymentDeadline, paymentLabel, statusColor, statusLabel, vnd } from '../orders';
import { ClaimForm } from './ClaimForm';
import { Modal } from './Modal';
import { toast } from './Toast';

interface MyOrdersModalProps {
  onClose: () => void;
  onShowPayment: (order: OrderResponseData) => void;
}

const row: React.CSSProperties = { display: 'flex', justifyContent: 'space-between', gap: '12px', fontSize: '12px', color: '#cbd5e1', padding: '3px 0' };
const smallButton: React.CSSProperties = { padding: '8px 14px', borderRadius: '10px', fontSize: '12px', fontWeight: 600, cursor: 'pointer', background: 'rgba(255, 255, 255, 0.05)', border: '1px solid rgba(255, 255, 255, 0.14)', color: '#e2e8f0' };
const dangerButton: React.CSSProperties = { ...smallButton, background: 'rgba(239, 68, 68, 0.12)', border: '1px solid rgba(239, 68, 68, 0.4)', color: '#fca5a5' };

/** Lịch sử đơn hàng của người đang đăng nhập: xem chi tiết, xem lại thông tin chuyển khoản, hủy đơn. */
export const MyOrdersModal: React.FC<MyOrdersModalProps> = ({ onClose, onShowPayment }) => {
  const [orders, setOrders] = useState<OrderResponseData[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [confirmingId, setConfirmingId] = useState<string | null>(null);
  const [cancellingId, setCancellingId] = useState<string | null>(null);
  const [claims, setClaims] = useState<Claim[]>([]);
  const [claimingId, setClaimingId] = useState<string | null>(null);

  const load = useCallback(async () => {
    const [res, claimRes] = await Promise.all([api.getMyOrders(), api.getMyClaims()]);
    if (claimRes.success && claimRes.data) setClaims(claimRes.data);
    if (res.success && res.data) {
      setOrders(res.data);
      setError(null);
    } else {
      setError(res.message ?? 'Không tải được danh sách đơn hàng.');
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const cancel = async (order: OrderResponseData) => {
    setCancellingId(order.id);
    const res = await api.cancelOrder(order.id);
    setCancellingId(null);
    setConfirmingId(null);
    if (res.success) {
      toast({ kind: 'success', message: `Đã hủy đơn ${order.orderNumber}.` });
    } else {
      toast({ kind: 'danger', message: res.message ?? 'Không hủy được đơn hàng.' });
    }
    // Tải lại cả khi lỗi: thường là do shop vừa đóng gói, trạng thái trên màn hình đã cũ
    await load();
  };

  return (
    <Modal title={<><Package size={20} color="#38bdf8" /> Đơn hàng của tôi</>} onClose={onClose}>
          {error && (
            <div role="alert" style={{ display: 'flex', alignItems: 'center', gap: '10px', padding: '12px 16px', borderRadius: '12px', background: 'rgba(239, 68, 68, 0.15)', border: '1px solid rgba(239, 68, 68, 0.3)', color: '#fca5a5', fontSize: '13px' }}>
              <AlertCircle size={18} style={{ flexShrink: 0 }} />
              <span style={{ flex: 1 }}>{error}</span>
              <button type="button" onClick={load} style={smallButton}>Thử lại</button>
            </div>
          )}
          {!orders && !error && (
            <div role="status" style={{ display: 'flex', justifyContent: 'center', gap: '8px', padding: '48px 0', color: '#94a3b8', fontSize: '14px' }}>
              <Loader2 size={18} className="spin" /> Đang tải đơn hàng…
            </div>
          )}
          {orders?.length === 0 && (
            <p style={{ textAlign: 'center', padding: '48px 0', color: '#94a3b8', fontSize: '14px' }}>Bạn chưa có đơn hàng nào.</p>
          )}

          {orders?.map((order) => (
            <details key={order.id} style={{ background: 'rgba(15, 23, 42, 0.6)', border: '1px solid rgba(255, 255, 255, 0.08)', borderRadius: '14px' }}>
              <summary style={{ padding: '14px 16px', cursor: 'pointer' }}>
                <span style={{ display: 'inline-flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '6px 14px', width: 'calc(100% - 20px)', verticalAlign: 'middle' }}>
                  <span>
                    <strong style={{ fontSize: '14px', color: '#f8fafc' }}>{order.orderNumber}</strong>
                    <span style={{ display: 'block', fontSize: '12px', color: '#94a3b8' }}>{new Date(order.createdAt).toLocaleString('vi-VN')}</span>
                  </span>
                  <span style={{ textAlign: 'right' }}>
                    <strong style={{ fontSize: '14px' }}>{vnd(order.finalAmount)}</strong>
                    <span style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: statusColor(order.status) }}>{orderStatusLabel(order)}</span>
                  </span>
                </span>
              </summary>

              <div style={{ padding: '0 16px 16px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
                {order.subOrders.map((sub) => (
                  <div key={sub.id} style={{ borderTop: '1px solid rgba(255, 255, 255, 0.08)', paddingTop: '10px' }}>
                    <div style={{ ...row, fontWeight: 700, color: '#f8fafc' }}>
                      <span>{sub.storeName ?? 'Nhà cung cấp'}</span>
                      <span style={{ color: statusColor(sub.status), whiteSpace: 'nowrap' }}>{statusLabel(sub.status)}</span>
                    </div>
                    {sub.items.map((item) => {
                      const itemClaims = claims.filter((c) => c.orderItemId === item.id);
                      const claimable = isDelivered(sub.status) && itemClaims.reduce((sum, c) => sum + c.quantity, 0) < item.quantity;
                      return (
                        <div key={item.id}>
                          <div style={row}>
                            <span>{item.productName} ({item.variantName}) x{item.quantity}</span>
                            <span>{vnd(item.subtotal)}</span>
                          </div>
                          {itemClaims.map((c) => (
                            <p key={c.id} style={{ fontSize: '12px', color: '#fbbf24' }}>
                              Khiếu nại {c.quantity} món {claimStatusLabel(c)}.{c.resolutionNotes && ` Shop trả lời: ${c.resolutionNotes}`}
                            </p>
                          ))}
                          {claimable && claimingId !== item.id && (
                            <button type="button" onClick={() => setClaimingId(item.id)} style={{ ...smallButton, padding: '5px 10px', margin: '4px 0' }}>Khiếu nại</button>
                          )}
                          {claimingId === item.id && (
                            <ClaimForm item={item} onCancel={() => setClaimingId(null)} onDone={() => { setClaimingId(null); load(); }} />
                          )}
                        </div>
                      );
                    })}
                  </div>
                ))}

                <div style={{ borderTop: '1px solid rgba(255, 255, 255, 0.08)', paddingTop: '10px' }}>
                  <div style={row}><span>Phí vận chuyển</span><span>{vnd(order.shippingFee)}</span></div>
                  <div style={row}><span>Thanh toán</span><span>{paymentLabel(order)}</span></div>
                  {order.paymentDueAt && <p style={{ fontSize: '12px', color: '#fbbf24', textAlign: 'right' }}>{paymentDeadline(order)}</p>}
                  <div style={row}><span style={{ whiteSpace: 'nowrap' }}>Giao đến</span><span style={{ textAlign: 'right' }}>{formatShippingAddress(order.shippingAddress)}</span></div>
                  {order.customerNotes && <div style={row}><span style={{ whiteSpace: 'nowrap' }}>Ghi chú</span><span style={{ textAlign: 'right' }}>{order.customerNotes}</span></div>}
                </div>

                <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'flex-end', alignItems: 'center', gap: '8px' }}>
                  {order.paymentMethod === 'BANK_TRANSFER' && order.paymentStatus === 'PENDING' && order.status !== 'CANCELLED' && (
                    <button type="button" onClick={() => onShowPayment(order)} style={{ ...smallButton, display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                      <QrCode size={14} /> Thông tin chuyển khoản
                    </button>
                  )}
                  {canCancel(order) && (confirmingId === order.id ? (
                    <>
                      <span style={{ fontSize: '12px', color: '#fca5a5' }}>Hủy đơn này? Không thể hoàn tác.</span>
                      <button type="button" onClick={() => setConfirmingId(null)} disabled={cancellingId !== null} style={smallButton}>Giữ đơn</button>
                      <button type="button" onClick={() => cancel(order)} disabled={cancellingId !== null} style={dangerButton}>
                        {cancellingId === order.id ? 'Đang hủy…' : 'Xác nhận hủy'}
                      </button>
                    </>
                  ) : (
                    <button type="button" onClick={() => setConfirmingId(order.id)} disabled={cancellingId !== null} style={dangerButton}>Hủy đơn</button>
                  ))}
                </div>
              </div>
            </details>
          ))}
    </Modal>
  );
};
