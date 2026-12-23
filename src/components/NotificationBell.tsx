import React, { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Bell } from 'lucide-react';
import { api, type AppNotification } from '../services/api';
import { Modal } from './Modal';

interface NotificationBellProps {
  /** Mở nơi liên quan: Kênh người bán hoặc đơn hàng của tôi. */
  onOpen: (forShop: boolean) => void;
}

export const NotificationBell: React.FC<NotificationBellProps> = ({ onOpen }) => {
  const [items, setItems] = useState<AppNotification[]>([]);
  const [open, setOpen] = useState(false);

  const load = useCallback(async () => {
    const res = await api.getNotifications();
    if (res.success && res.data) setItems(res.data);
    return res.data ?? [];
  }, []);

  // Hỏi lại mỗi phút; tab đang ẩn thì thôi, quay lại tab thì hỏi ngay
  useEffect(() => {
    const refresh = () => { if (!document.hidden) load(); };
    refresh();
    const timer = setInterval(refresh, 60_000);
    document.addEventListener('visibilitychange', refresh);
    return () => { clearInterval(timer); document.removeEventListener('visibilitychange', refresh); };
  }, [load]);

  const unread = items.filter((n) => !n.read).length;

  const show = async () => {
    setOpen(true);
    const latest = (await load())[0];
    if (latest) await api.markNotificationsRead(latest.createdAt);
  };

  // Giữ dấu "mới" trong lúc xem, đóng lại mới tính là đã đọc
  const close = () => { setOpen(false); load(); };

  return (
    <>
      <button
        type="button"
        onClick={show}
        aria-label={unread > 0 ? `Thông báo, ${unread} mới` : 'Thông báo'}
        style={{ position: 'relative', width: '40px', height: '40px', display: 'grid', placeItems: 'center', background: 'rgba(56, 189, 248, 0.1)', border: '1px solid rgba(56, 189, 248, 0.25)', borderRadius: '50%', cursor: 'pointer' }}
      >
        <Bell size={17} color="#f8fafc" />
        {unread > 0 && (
          <span style={{ position: 'absolute', top: '-4px', right: '-4px', minWidth: '18px', height: '18px', display: 'grid', placeItems: 'center', borderRadius: '9px', background: '#e11d48', color: '#fff', fontSize: '10px', fontWeight: 700 }}>{unread}</span>
        )}
      </button>
      {/* Thanh trên có backdrop-filter nên hộp thoại phải nằm ngoài nó mới phủ được cả màn hình */}
      {open && createPortal(
        <Modal title={<><Bell size={20} color="#38bdf8" /> Thông báo</>} onClose={close} maxWidth="520px">
          {items.length === 0 && <p style={{ color: '#94a3b8', fontSize: '14px' }}>Chưa có thông báo nào.</p>}
          {items.map((n) => (
            <button
              key={n.id}
              type="button"
              onClick={() => { close(); onOpen(n.forShop); }}
              style={{ flexShrink: 0, padding: '12px 14px', borderRadius: '12px', textAlign: 'left', cursor: 'pointer', color: '#f8fafc', fontFamily: 'inherit', fontSize: '14px', overflowWrap: 'anywhere', background: n.read ? 'rgba(255, 255, 255, 0.03)' : 'rgba(56, 189, 248, 0.12)', border: '1px solid rgba(255, 255, 255, 0.08)' }}
            >
              {n.message}
              <span style={{ display: 'block', marginTop: '4px', fontSize: '12px', color: '#94a3b8' }}>{!n.read && 'Mới · '}{new Date(n.createdAt).toLocaleString('vi-VN')}</span>
            </button>
          ))}
        </Modal>,
        document.body,
      )}
    </>
  );
};
