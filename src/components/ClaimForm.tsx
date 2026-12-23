import React, { useState } from 'react';
import { api, type ClaimType, type OrderItemResponse } from '../services/api';
import { CLAIM_TYPES, claimTypesFor } from '../orders';
import { Button } from './Button';
import { toast } from './Toast';

/** Khách khiếu nại một sản phẩm đã nhận. */
export const ClaimForm: React.FC<{ item: OrderItemResponse; onDone: () => void; onCancel: () => void }> = ({ item, onDone, onCancel }) => {
  const types = claimTypesFor(item);
  const [claimType, setClaimType] = useState<ClaimType>(types[0]);
  const [quantity, setQuantity] = useState(1);
  const [reason, setReason] = useState('');
  const [proofUrl, setProofUrl] = useState('');
  const [sending, setSending] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSending(true);
    const res = await api.createClaim({ orderItemId: item.id, claimType, quantity, reason: reason.trim(), proofUrl: proofUrl.trim() });
    setSending(false);
    if (!res.success) {
      toast({ kind: 'danger', message: res.message ?? 'Không gửi được khiếu nại.' });
      return;
    }
    toast({ kind: 'success', message: 'Đã gửi khiếu nại, shop sẽ xem và trả lời.' });
    onDone();
  };

  return (
    <form onSubmit={submit} aria-label={`Khiếu nại ${item.productName}`} style={{ display: 'flex', flexDirection: 'column', alignItems: 'stretch', gap: '12px', padding: '12px', margin: '6px 0', borderRadius: '12px', background: 'rgba(255, 255, 255, 0.04)' }}>
      <div className="field-grid">
        <label className="field">
          Vấn đề
          <select value={claimType} onChange={(e) => setClaimType(e.target.value as ClaimType)}>
            {types.map((t) => <option key={t} value={t}>{CLAIM_TYPES[t]}</option>)}
          </select>
        </label>
        <label className="field">Số lượng bị lỗi<input type="number" required min={1} max={item.quantity} value={quantity} onChange={(e) => setQuantity(Number(e.target.value))} /></label>
      </div>
      <label className="field">Mô tả<textarea required maxLength={1000} rows={3} value={reason} onChange={(e) => setReason(e.target.value)} /></label>
      <label className="field">Link video hoặc ảnh (Google Drive, YouTube…, mở quyền xem)<input type="url" required maxLength={2048} pattern="https://.+" title="Đường dẫn bắt đầu bằng https://" placeholder="https://" value={proofUrl} onChange={(e) => setProofUrl(e.target.value)} /></label>
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
        <Button variant="secondary" size="sm" disabled={sending} onClick={onCancel}>Bỏ</Button>
        <Button type="submit" size="sm" disabled={sending} loading={sending}>Gửi khiếu nại</Button>
      </div>
    </form>
  );
};
