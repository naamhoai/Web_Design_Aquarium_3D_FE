import React, { useId } from 'react';
import { X } from 'lucide-react';

interface ModalProps {
  title: React.ReactNode;
  onClose: () => void;
  maxWidth?: string;
  children: React.ReactNode;
}

/** Khung hộp thoại: tiêu đề, nút đóng, phần thân cuộn được. */
export const Modal: React.FC<ModalProps> = ({ title, onClose, maxWidth = '720px', children }) => {
  const titleId = useId();
  return (
    <div
      style={{ position: 'fixed', inset: 0, zIndex: 9999, background: 'rgba(2, 6, 12, 0.85)', backdropFilter: 'blur(12px)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '16px' }}
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        style={{ width: '100%', maxWidth, maxHeight: '92vh', display: 'flex', flexDirection: 'column', overflow: 'hidden', background: 'linear-gradient(180deg, #0b1320 0%, #070d17 100%)', border: '1px solid rgba(56, 189, 248, 0.28)', borderRadius: '24px', color: '#f8fafc' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px', padding: '20px 24px', borderBottom: '1px solid rgba(255, 255, 255, 0.08)' }}>
          <h2 id={titleId} style={{ margin: 0, fontSize: '19px', fontWeight: 800, fontFamily: 'var(--font-heading)', display: 'flex', alignItems: 'center', gap: '10px' }}>{title}</h2>
          <button type="button" onClick={onClose} aria-label="Đóng" style={{ background: 'rgba(255, 255, 255, 0.06)', border: 'none', width: '36px', height: '36px', borderRadius: '50%', display: 'grid', placeItems: 'center', flexShrink: 0, color: '#94a3b8', cursor: 'pointer' }}>
            <X size={18} />
          </button>
        </div>
        <div style={{ overflowY: 'auto', padding: '20px 24px', display: 'flex', flexDirection: 'column', gap: '12px' }}>{children}</div>
      </div>
    </div>
  );
};
