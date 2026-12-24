import React, { useCallback, useEffect, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { api, type Shop, type ShopStatus } from '../services/api';
import { Button } from './Button';
import { toast } from './Toast';

const card: React.CSSProperties = { background: 'rgba(15, 23, 42, 0.6)', border: '1px solid rgba(255, 255, 255, 0.08)', borderRadius: '14px', padding: '16px', marginBottom: '14px' };
const muted: React.CSSProperties = { fontSize: '13px', color: '#94a3b8', overflowWrap: 'anywhere' };

const GROUPS: { status: ShopStatus; title: string; approve: string; block?: { to: ShopStatus; label: string; ask: string } }[] = [
  { status: 'PENDING', title: 'Chờ duyệt', approve: 'Duyệt', block: { to: 'REJECTED', label: 'Từ chối', ask: 'Từ chối đăng ký này?' } },
  { status: 'ACTIVE', title: 'Đang hoạt động', approve: 'Lưu hoa hồng', block: { to: 'SUSPENDED', label: 'Tạm khóa', ask: 'Shop sẽ ngừng bán và không xử lý được cả đơn đang giao. Tạm khóa?' } },
  { status: 'SUSPENDED', title: 'Tạm khóa', approve: 'Mở khóa' },
  { status: 'REJECTED', title: 'Đã từ chối', approve: 'Duyệt lại' },
];

/** Admin duyệt đăng ký, tạm khóa shop và đặt hoa hồng. */
export const AdminShops: React.FC = () => {
  const [shops, setShops] = useState<Shop[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  /** Shop đang chờ bấm lần hai để từ chối hoặc tạm khóa. */
  const [askingId, setAskingId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async () => {
    const res = await api.getShops();
    if (res.success && res.data) setShops(res.data);
    setError(res.success ? null : res.message ?? 'Không tải được danh sách shop.');
  }, []);

  useEffect(() => { load(); }, [load]);

  const update = async (shop: Shop, status: ShopStatus, done: string, commissionRate?: number) => {
    setBusyId(shop.id);
    const res = await api.setShopStatus(shop.id, status, commissionRate);
    toast(res.success
      ? { kind: 'success', message: `${shop.storeName}: ${done}.` }
      : { kind: 'danger', message: res.message ?? 'Không cập nhật được shop.' });
    // Tải lại cả khi lỗi: trạng thái trên màn hình có thể đã cũ
    await load();
    setAskingId(null);
    setBusyId(null);
  };

  return (
    <section aria-label="Quản lý shop">
      <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
        <Button variant="secondary" size="sm" iconLeft={<RefreshCw size={14} />} onClick={load}>Tải lại</Button>
      </div>
      {error && <p role="alert" style={{ color: '#fca5a5', fontSize: '14px' }}>{error}</p>}
      {!shops && !error && <p role="status" style={muted}>Đang tải…</p>}

      {shops && GROUPS.map(({ status, title, approve, block }) => {
        const group = shops.filter((s) => s.status === status);
        if (group.length === 0 && status !== 'PENDING') return null;
        return (
          <section key={status} aria-label={title}>
            <h2 style={{ fontSize: '17px', fontWeight: 700, margin: '24px 0 12px', fontFamily: 'var(--font-body)' }}>{title} ({group.length})</h2>
            {group.length === 0 && <p style={muted}>Không có shop nào chờ duyệt.</p>}
            {group.map((shop) => (
              <article key={shop.id} style={card}>
                <strong style={{ fontSize: '15px', overflowWrap: 'anywhere' }}>{shop.storeName}</strong>
                <p style={muted}>{shop.slug} · đăng ký {new Date(shop.createdAt).toLocaleDateString('vi-VN')}</p>
                <p style={muted}>Giấy phép: {shop.businessLicense || 'không có'} · Mã số thuế: {shop.taxCode || 'không có'}</p>
                {shop.description && <p style={{ ...muted, color: '#cbd5e1', marginTop: '6px', whiteSpace: 'pre-line' }}>{shop.description}</p>}
                {askingId === shop.id && block ? (
                  <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'flex-end', alignItems: 'center', gap: '8px', marginTop: '12px' }}>
                    <span style={{ fontSize: '13px', color: '#fca5a5' }}>{block.ask}</span>
                    <Button variant="secondary" size="sm" disabled={busyId !== null} onClick={() => setAskingId(null)}>Không</Button>
                    <Button variant="danger" size="sm" disabled={busyId !== null} loading={busyId === shop.id} onClick={() => update(shop, block.to, `đã ${block.label.toLowerCase()}`)}>{block.label}</Button>
                  </div>
                ) : (
                  <form
                    style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'flex-end', alignItems: 'flex-end', gap: '8px', marginTop: '12px' }}
                    onSubmit={(e) => {
                      e.preventDefault();
                      update(shop, 'ACTIVE', `đã ${approve.toLowerCase()}`, Number(new FormData(e.currentTarget).get('commission')));
                    }}
                  >
                    <label className="field" style={{ width: '120px' }}>Hoa hồng (%)<input name="commission" type="number" required min={0} max={50} step={0.01} defaultValue={shop.commissionRate} /></label>
                    {block && <Button type="button" variant="danger" size="sm" disabled={busyId !== null} onClick={() => setAskingId(shop.id)}>{block.label}</Button>}
                    <Button type="submit" size="sm" disabled={busyId !== null} loading={busyId === shop.id}>{approve}</Button>
                  </form>
                )}
              </article>
            ))}
          </section>
        );
      })}
    </section>
  );
};
