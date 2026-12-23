import React, { useState } from 'react';
import { api, type MyReview } from '../services/api';
import { Button } from './Button';
import { toast } from './Toast';

interface ReviewFormProps {
  kind: 'product' | 'shop';
  /** Dòng hàng khi đánh giá sản phẩm, đơn con khi đánh giá shop. */
  id: string;
  name: string;
  current?: MyReview;
  onDone: () => void;
  onCancel: () => void;
}

export const ReviewForm: React.FC<ReviewFormProps> = ({ kind, id, name, current, onDone, onCancel }) => {
  const [rating, setRating] = useState(current?.rating ?? 5);
  const [comment, setComment] = useState(current?.comment ?? '');
  const [sending, setSending] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSending(true);
    const res = await api.saveReview(kind, id, { rating, comment: comment.trim() });
    setSending(false);
    if (!res.success) {
      toast({ kind: 'danger', message: res.message ?? 'Không gửi được đánh giá.' });
      return;
    }
    toast({ kind: 'success', message: 'Cảm ơn bạn đã đánh giá.' });
    onDone();
  };

  return (
    <form onSubmit={submit} aria-label={`Đánh giá ${name}`} style={{ display: 'flex', flexDirection: 'column', alignItems: 'stretch', gap: '12px', padding: '12px', margin: '6px 0', borderRadius: '12px', background: 'rgba(255, 255, 255, 0.04)' }}>
      <label className="field">
        Đánh giá {name}
        <select value={rating} onChange={(e) => setRating(Number(e.target.value))}>
          {['Rất tệ', 'Tệ', 'Bình thường', 'Tốt', 'Rất tốt'].map((label, i) => <option key={label} value={i + 1}>{'★'.repeat(i + 1)} {label}</option>).reverse()}
        </select>
      </label>
      <label className="field">Nhận xét (không bắt buộc, hiện công khai)<textarea maxLength={1000} rows={2} value={comment} onChange={(e) => setComment(e.target.value)} /></label>
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
        <Button variant="secondary" size="sm" disabled={sending} onClick={onCancel}>Bỏ</Button>
        <Button type="submit" size="sm" disabled={sending} loading={sending}>Gửi đánh giá</Button>
      </div>
    </form>
  );
};
