import React, { useCallback, useEffect, useState } from 'react';
import { Store } from 'lucide-react';
import { api, type Shop } from '../services/api';
import { Button } from './Button';
import { Modal } from './Modal';
import { toast } from './Toast';

const text: React.CSSProperties = { fontSize: '14px', lineHeight: 1.6, color: '#cbd5e1' };

/** "Thủy Sinh Đà Nẵng" → "thuy-sinh-da-nang" */
const toSlug = (name: string) => name.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd')
  .replace(/[^a-z0-9]+/g, '-').slice(0, 100).replace(/^-|-$/g, '');

/** Khách đăng ký mở shop và xem kết quả duyệt. */
export const ShopRegisterModal: React.FC<{ onClose: () => void; onOpenPortal: () => void }> = ({ onClose, onOpenPortal }) => {
  /** undefined: đang tải, null: chưa đăng ký. */
  const [shop, setShop] = useState<Shop | null>();
  const [error, setError] = useState<string | null>(null);
  const [storeName, setStoreName] = useState('');
  /** null: khách chưa tự sửa, lấy theo tên shop. */
  const [customSlug, setCustomSlug] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const res = await api.getMyShop();
    if (res.success && res.data) setShop(res.data);
    else if (res.status === 404) setShop(null);
    setError(res.success || res.status === 404 ? null : res.message ?? 'Không tải được thông tin shop.');
  }, []);

  useEffect(() => { load(); }, [load]);

  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const value = (name: string) => String(form.get(name)).trim();
    setBusy(true);
    const res = await api.registerShop({
      storeName: value('storeName'),
      slug: value('slug'),
      description: value('description'),
      businessLicense: value('businessLicense'),
      taxCode: value('taxCode'),
    });
    setBusy(false);
    if (res.success && res.data) setShop(res.data);
    else toast({ kind: 'danger', message: res.message ?? 'Không gửi được đăng ký.' });
  };

  const openPortal = async () => {
    setBusy(true);
    // Phiên hiện tại vẫn mang vai trò khách, phải làm mới mới vào được Kênh người bán
    const user = await api.refreshSession();
    setBusy(false);
    if (user?.role === 'SUPPLIER') onOpenPortal();
    else toast({ kind: 'danger', message: 'Chưa mở được Kênh người bán, vui lòng thử lại.' });
  };

  return (
    <Modal title={<><Store size={20} color="#38bdf8" /> Đăng ký bán hàng</>} onClose={onClose} maxWidth="520px">
      {error && <p role="alert" style={{ ...text, color: '#fca5a5' }}>{error} <Button variant="secondary" size="sm" onClick={load}>Thử lại</Button></p>}
      {shop === undefined && !error && <p role="status" style={text}>Đang tải…</p>}

      {shop && (
        <div role="status" style={text}>
          <strong style={{ display: 'block', fontSize: '16px', color: '#f8fafc', marginBottom: '6px' }}>{shop.storeName}</strong>
          {shop.status === 'PENDING' && 'Đăng ký đang chờ quản trị viên duyệt. Mở lại mục này để xem kết quả.'}
          {shop.status === 'REJECTED' && 'Đăng ký đã bị từ chối. Hãy liên hệ quản trị viên nếu cần xem xét lại.'}
          {shop.status === 'SUSPENDED' && 'Shop đang bị tạm khóa. Hãy liên hệ quản trị viên.'}
          {shop.status === 'ACTIVE' && 'Shop đã được duyệt.'}
        </div>
      )}
      {shop?.status === 'ACTIVE' && <Button loading={busy} onClick={openPortal}>Vào Kênh người bán</Button>}

      {shop === null && (
        <form onSubmit={submit} style={{ display: 'flex', flexDirection: 'column', alignItems: 'stretch', gap: '14px' }}>
          <p style={text}>Quản trị viên sẽ duyệt trước khi shop được bán hàng.</p>
          <label className="field">Tên shop *<input name="storeName" required maxLength={200} pattern=".*\S.*" title="Nhập tên shop" value={storeName} onChange={(e) => setStoreName(e.target.value)} /></label>
          <label className="field">Tên trên đường dẫn *<input name="slug" required minLength={3} maxLength={100} pattern="[a-z0-9][a-z0-9\-]+[a-z0-9]" title="Từ 3 ký tự, chỉ gồm chữ thường không dấu, số và dấu gạch ngang" value={customSlug ?? toSlug(storeName)} onChange={(e) => setCustomSlug(e.target.value)} /></label>
          <label className="field">Giới thiệu<textarea name="description" rows={3} maxLength={2000} /></label>
          <div className="field-grid">
            <label className="field">Số giấy phép kinh doanh<input name="businessLicense" maxLength={100} /></label>
            <label className="field">Mã số thuế<input name="taxCode" pattern="[0-9\-]{10,14}" title="Từ 10 đến 14 ký tự, gồm số và dấu gạch ngang" /></label>
          </div>
          <Button type="submit" loading={busy}>Gửi đăng ký</Button>
        </form>
      )}
    </Modal>
  );
};
