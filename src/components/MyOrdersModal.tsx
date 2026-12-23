import React, { useCallback, useEffect, useState } from 'react';
import { AlertCircle, Loader2, Package, QrCode } from 'lucide-react';
import { api, type Claim, type MyReview, type OrderResponseData } from '../services/api';
import { canCancel, claimStatusLabel, formatShippingAddress, isDelivered, orderStatusLabel, paymentDeadline, paymentLabel, statusColor, statusLabel, vnd } from '../orders';
import { ClaimForm } from './ClaimForm';
import { Modal } from './Modal';
import { ReviewForm } from './ReviewForm';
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
  const [reviews, setReviews] = useState<MyReview[]>([]);
  /** Biểu mẫu đang mở: "claim:<dòng hàng>", "review:<dòng hàng>" hoặc "shop:<đơn con>". */
  const [openForm, setOpenForm] = useState<string | null>(null);

  const load = useCallback(async () => {
    const [res, claimRes, reviewRes] = await Promise.all([api.getMyOrders(), api.getMyClaims(), api.getMyReviews()]);
    if (reviewRes.success && reviewRes.data) setReviews(reviewRes.data);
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

  const formDone = () => { setOpenForm(null); load(); };
  const openButton = (form: string, label: string) => (
    <button type="button" onClick={() => setOpenForm(form)} style={{ ...smallButton, padding: '5px 10px' }}>{label}</button>
  );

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
                      const review = reviews.find((r) => r.targetId === item.id);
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
                          {isDelivered(sub.status) && (
                            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', margin: '4px 0' }}>
                              {openButton(`review:${item.id}`, review ? `Sửa đánh giá (${review.rating}★)` : 'Đánh giá')}
                              {claimable && openButton(`claim:${item.id}`, 'Khiếu nại')}
                            </div>
                          )}
                          {openForm === `review:${item.id}` && (
                            <ReviewForm kind="product" id={item.id} name={item.productName} current={review} onCancel={() => setOpenForm(null)} onDone={formDone} />
                          )}
                          {openForm === `claim:${item.id}` && (
                            <ClaimForm item={item} onCancel={() => setOpenForm(null)} onDone={formDone} />
                          )}
                        </div>
                      );
                    })}
                    {isDelivered(sub.status) && openButton(`shop:${sub.id}`, reviews.some((r) => r.targetId === sub.supplierId) ? 'Sửa đánh giá shop' : 'Đánh giá shop')}
                    {openForm === `shop:${sub.id}` && (
                      <ReviewForm kind="shop" id={sub.id} name={sub.storeName ?? 'shop'} current={reviews.find((r) => r.targetId === sub.supplierId)} onCancel={() => setOpenForm(null)} onDone={formDone} />
                    )}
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
