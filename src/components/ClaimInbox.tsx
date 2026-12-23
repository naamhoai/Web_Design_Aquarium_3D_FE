import React, { useCallback, useEffect, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { api, type ApiResult, type Claim } from '../services/api';
import { CLAIM_TYPES, claimStatusLabel, formatShippingAddress, vnd } from '../orders';
import { Button } from './Button';
import { toast } from './Toast';

type Resolution = 'APPROVED' | 'REPLACED' | 'REJECTED';

const card: React.CSSProperties = { background: 'rgba(15, 23, 42, 0.6)', border: '1px solid rgba(255, 255, 255, 0.08)', borderRadius: '14px', padding: '16px', marginBottom: '14px', overflowWrap: 'anywhere' };
const muted: React.CSSProperties = { fontSize: '13px', color: '#94a3b8' };

/** Khiếu nại của khách: shop trả lời hàng của mình; admin trả lời thay và ghi nhận đã hoàn tiền. */
export const ClaimInbox: React.FC<{ admin?: boolean }> = ({ admin }) => {
  const [claims, setClaims] = useState<Claim[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notes, setNotes] = useState<Record<string, string>>({});
  /** Nút đang chờ bấm lần hai. */
  const [asking, setAsking] = useState<{ id: string; action: Resolution | 'REFUNDED' } | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const res = await api.getReceivedClaims();
    if (res.success && res.data) {
      setClaims(res.data);
      setError(null);
    } else {
      setError(res.message ?? 'Không tải được khiếu nại.');
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const run = async (action: Promise<ApiResult<Claim>>) => {
    setBusy(true);
    const res = await action;
    toast(res.success && res.data
      ? { kind: 'success', message: `Khiếu nại đơn ${res.data.orderNumber}: ${claimStatusLabel(res.data)}.` }
      : { kind: 'danger', message: res.message ?? 'Không xử lý được khiếu nại.' });
    await load();
    setAsking(null);
    setBusy(false);
  };

  const question = (claim: Claim, action: Resolution | 'REFUNDED') => ({
    APPROVED: `Đồng ý hoàn ${vnd(claim.amount)} cho khách?`,
    REPLACED: 'Shop gửi hàng thay thế? Nhớ tự xuất kho số hàng gửi bù.',
    REJECTED: 'Từ chối? Khách không gửi lại được cho món này.',
    REFUNDED: `Bạn đã chuyển trả khách ${vnd(claim.amount)}?`,
  })[action];

  return (
    <section aria-label="Khiếu nại của khách">
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '12px', margin: '0 0 12px' }}>
        <h2 style={{ fontSize: '17px', fontWeight: 700, fontFamily: 'var(--font-body)' }}>Khiếu nại của khách{claims && ` (${claims.length})`}</h2>
        <Button variant="secondary" size="sm" iconLeft={<RefreshCw size={14} />} onClick={load}>Tải lại</Button>
      </div>
      {error && <p role="alert" style={{ color: '#fca5a5', fontSize: '14px', marginBottom: '12px' }}>{error}</p>}
      {!claims && !error && <p role="status" style={muted}>Đang tải…</p>}
      {claims?.length === 0 && <p style={{ ...muted, padding: '16px 0' }}>Không có khiếu nại nào.</p>}

      {claims?.map((claim) => (
        <article key={claim.id} style={card}>
          <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: '6px 14px' }}>
            <strong style={{ fontSize: '15px' }}>{claim.orderNumber}</strong>
            <strong style={{ fontSize: '13px', color: claim.status === 'PENDING' ? '#fbbf24' : '#38bdf8' }}>Khiếu nại {claimStatusLabel(claim)}</strong>
          </div>
          <p style={{ fontSize: '14px', marginTop: '6px' }}>{claim.productName} ({claim.variantName}), lỗi {claim.quantity}, trị giá {vnd(claim.amount)}</p>
          <p style={muted}>{admin && `${claim.storeName} · `}{CLAIM_TYPES[claim.claimType]} · gửi {new Date(claim.createdAt).toLocaleString('vi-VN')}</p>
          <p style={{ fontSize: '14px', margin: '8px 0' }}>{claim.reason}</p>
          <p style={muted}><a href={claim.proofUrl} target="_blank" rel="noopener noreferrer" style={{ color: '#38bdf8' }}>Xem bằng chứng</a> ({new URL(claim.proofUrl).host})</p>
          <p style={muted}>Khách: {formatShippingAddress(claim.shippingAddress ?? '')}</p>
          {claim.resolutionNotes && <p style={muted}>Trả lời: {claim.resolutionNotes}</p>}

          {claim.status === 'PENDING' && (
            <label className="field" style={{ marginTop: '12px' }}>
              Trả lời khách (bắt buộc khi từ chối)
              <textarea maxLength={1000} rows={2} value={notes[claim.id] ?? ''} onChange={(e) => setNotes((prev) => ({ ...prev, [claim.id]: e.target.value }))} />
            </label>
          )}
          {admin && claim.status === 'APPROVED' && claim.paymentMethod === 'COD' && <p style={{ ...muted, color: '#fbbf24' }}>Đơn COD: gọi khách lấy số tài khoản trước khi chuyển trả.</p>}

          <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'flex-end', alignItems: 'center', gap: '8px', marginTop: '12px' }}>
            {asking?.id === claim.id ? (
              <>
                <span style={{ fontSize: '13px', color: '#fca5a5' }}>{question(claim, asking.action)}</span>
                <Button variant="secondary" size="sm" disabled={busy} onClick={() => setAsking(null)}>Chưa</Button>
                <Button size="sm" disabled={busy} loading={busy} onClick={() => run(asking.action === 'REFUNDED'
                  ? api.confirmClaimRefund(claim.id)
                  : api.resolveClaim(claim.id, asking.action, (notes[claim.id] ?? '').trim()))}>Xác nhận</Button>
              </>
            ) : claim.status === 'PENDING' ? (
              <>
                <Button variant="danger" size="sm" disabled={busy || !notes[claim.id]?.trim()} onClick={() => setAsking({ id: claim.id, action: 'REJECTED' })}>Từ chối</Button>
                <Button variant="secondary" size="sm" disabled={busy} onClick={() => setAsking({ id: claim.id, action: 'REPLACED' })}>Gửi hàng thay thế</Button>
                <Button size="sm" disabled={busy} onClick={() => setAsking({ id: claim.id, action: 'APPROVED' })}>Đồng ý hoàn tiền</Button>
              </>
            ) : admin && claim.status === 'APPROVED' && (
              <Button size="sm" disabled={busy} onClick={() => setAsking({ id: claim.id, action: 'REFUNDED' })}>Ghi nhận đã hoàn tiền</Button>
            )}
          </div>
        </article>
      ))}
    </section>
  );
};
