import React, { useEffect, useState } from 'react';
import { api, type Review } from '../services/api';
import { Modal } from './Modal';
import { Stars } from './Stars';

interface ReviewsModalProps {
  kind: 'product' | 'shop';
  id: string;
  name: string;
  onClose: () => void;
}

/** Đánh giá công khai của một sản phẩm hoặc một shop. */
export const ReviewsModal: React.FC<ReviewsModalProps> = ({ kind, id, name, onClose }) => {
  const [reviews, setReviews] = useState<Review[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api.getReviews(kind, id).then((res) => {
      if (res.success && res.data) setReviews(res.data);
      else setError(res.message ?? 'Không tải được đánh giá.');
    });
  }, [kind, id]);

  return (
    <Modal title={`Đánh giá ${name}`} onClose={onClose} maxWidth="560px">
      {error && <p role="alert" style={{ color: '#fca5a5', fontSize: '14px' }}>{error}</p>}
      {!reviews && !error && <p role="status" style={{ color: '#94a3b8', fontSize: '14px' }}>Đang tải…</p>}
      {reviews?.length === 0 && <p style={{ color: '#94a3b8', fontSize: '14px' }}>Chưa có đánh giá.</p>}
      {reviews?.map((r, i) => (
        <article key={i} style={{ paddingBottom: '12px', borderBottom: '1px solid rgba(255, 255, 255, 0.08)', overflowWrap: 'anywhere' }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '8px', fontSize: '13px' }}>
            <strong>{r.author}</strong>
            <Stars value={r.rating} />
            <span style={{ color: '#94a3b8', fontSize: '12px' }}>{new Date(r.createdAt).toLocaleDateString('vi-VN')}, đã mua hàng</span>
          </div>
          {r.comment && <p style={{ marginTop: '6px', fontSize: '14px', color: '#cbd5e1' }}>{r.comment}</p>}
        </article>
      ))}
    </Modal>
  );
};
