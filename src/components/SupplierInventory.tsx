import React, { useCallback, useEffect, useState } from 'react';
import { AlertTriangle } from 'lucide-react';
import { api, type ApiResult, type InventoryItem, type SupplierProduct, type Warehouse } from '../services/api';
import { Button } from './Button';
import { toast } from './Toast';

const card: React.CSSProperties = { background: 'rgba(15, 23, 42, 0.6)', border: '1px solid rgba(255, 255, 255, 0.08)', borderRadius: '14px', padding: '16px', marginBottom: '14px' };
const cell: React.CSSProperties = { padding: '10px 12px', textAlign: 'left', verticalAlign: 'middle' };
const numberCell: React.CSSProperties = { ...cell, textAlign: 'right' };

export const SupplierInventory: React.FC = () => {
  const [warehouses, setWarehouses] = useState<Warehouse[] | null>(null);
  const [products, setProducts] = useState<SupplierProduct[]>([]);
  /** Tồn của mọi kho; lọc theo kho đang chọn khi hiển thị. */
  const [items, setItems] = useState<InventoryItem[]>([]);
  const [warehouseId, setWarehouseId] = useState('');
  const [variantId, setVariantId] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const [wh, prod] = await Promise.all([api.getMyWarehouses(), api.getSupplierProducts()]);
    const stocks = await Promise.all((wh.data ?? []).map((w) => api.getWarehouseStock(w.id)));
    const failed = [wh, prod, ...stocks].find((r) => !r.success);
    if (failed || !wh.data) {
      setError(failed?.message ?? 'Không tải được tồn kho.');
      return;
    }
    const list = wh.data;
    setError(null);
    setProducts(prod.data ?? []);
    setItems(stocks.flatMap((s) => s.data ?? []));
    setWarehouses(list);
    setWarehouseId((current) => current || (list[0]?.id ?? ''));
  }, []);

  useEffect(() => { load(); }, [load]);

  const run = async (call: Promise<ApiResult<InventoryItem>>, successMessage: string): Promise<boolean> => {
    setBusy(true);
    const res = await call;
    setBusy(false);
    const saved = res.data;
    if (!res.success || !saved) {
      toast({ kind: 'danger', message: res.message ?? 'Không cập nhật được tồn kho.', duration: 6000 });
      return false;
    }
    setItems((prev) => (prev.some((i) => i.id === saved.id) ? prev.map((i) => (i.id === saved.id ? saved : i)) : [saved, ...prev]));
    toast({ kind: 'success', message: successMessage });
    return true;
  };

  const submitStock = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formEl = e.currentTarget;
    const form = new FormData(formEl);
    const direction = form.get('direction') === 'stock-out' ? 'stock-out' : 'stock-in';
    const quantity = Number(form.get('quantity'));
    const note = String(form.get('note') ?? '').trim();
    const ok = await run(
      api.changeStock(direction, { warehouseId, productVariantId: variantId, quantity, note: note || undefined }),
      direction === 'stock-in' ? `Đã nhập ${quantity} sản phẩm.` : `Đã xuất ${quantity} sản phẩm.`,
    );
    if (ok) {
      formEl.reset();
      setVariantId('');
    }
  };

  const submitThreshold = (e: React.FormEvent<HTMLFormElement>, item: InventoryItem) => {
    e.preventDefault();
    run(api.setLowStockThreshold(item.id, Number(new FormData(e.currentTarget).get('threshold'))), 'Đã lưu ngưỡng cảnh báo.');
  };

  if (error) return <p role="alert" style={{ color: '#fca5a5', fontSize: '14px' }}>{error} <Button variant="secondary" size="sm" onClick={load}>Thử lại</Button></p>;
  if (!warehouses) return <p role="status" style={{ color: '#94a3b8', fontSize: '14px' }}>Đang tải tồn kho…</p>;
  if (warehouses.length === 0) return <p style={{ color: '#94a3b8', fontSize: '14px' }}>Shop chưa có kho nào nên chưa nhập hàng được. Hãy liên hệ quản trị viên để thêm kho.</p>;

  const sellingVariantIds = new Set(products.filter((p) => p.status === 'ACTIVE').flatMap((p) => p.variants.filter((v) => v.isActive).map((v) => v.id)));
  // Hàng đã ngừng bán thì hết cũng không cần nhắc nhập thêm
  const lowStock = items.filter((i) => i.isLowStock && sellingVariantIds.has(i.productVariantId));
  const visible = items.filter((i) => i.warehouseId === warehouseId);
  const warehouseName = (id: string) => warehouses.find((w) => w.id === id)?.name;

  return (
    <section aria-label="Tồn kho của shop">
      {lowStock.length > 0 && (
        <div style={{ ...card, background: 'rgba(245, 158, 11, 0.1)', border: '1px solid rgba(245, 158, 11, 0.35)' }}>
          <h2 style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '15px', color: '#fcd34d', marginBottom: '8px' }}>
            <AlertTriangle size={16} /> {lowStock.length} mặt hàng sắp hết
          </h2>
          {lowStock.map((item) => (
            <div key={item.id} style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '4px 12px', fontSize: '13px' }}>
              <span style={{ flex: '1 1 240px' }}>{item.productName} ({item.variantName}), {warehouseName(item.warehouseId)}: còn <strong>{item.availableQuantity}</strong></span>
              <Button variant="ghost" size="sm" onClick={() => { setWarehouseId(item.warehouseId); setVariantId(item.productVariantId); document.getElementById('stock-quantity')?.focus(); }}>Nhập thêm</Button>
            </div>
          ))}
        </div>
      )}

      <form style={card} onSubmit={submitStock}>
        <div className="field-grid">
          <label className="field">
            Kho
            <select required value={warehouseId} onChange={(e) => setWarehouseId(e.target.value)}>
              {warehouses.map((w) => <option key={w.id} value={w.id}>{w.name}, {w.city}{w.isActive ? '' : ' (tạm đóng)'}</option>)}
            </select>
          </label>
          <label className="field">
            Sản phẩm *
            <select required value={variantId} onChange={(e) => setVariantId(e.target.value)}>
              <option value="" disabled>Chọn sản phẩm</option>
              {products.map((p) => (
                <optgroup key={p.id} label={p.name}>
                  {p.variants.map((v) => <option key={v.id} value={v.id}>{v.name} [{v.sku}]{sellingVariantIds.has(v.id) ? '' : ' (ngừng bán)'}</option>)}
                </optgroup>
              ))}
            </select>
          </label>
          <label className="field">
            Thao tác
            <select name="direction">
              <option value="stock-in">Nhập kho</option>
              <option value="stock-out">Xuất kho, điều chỉnh giảm</option>
            </select>
          </label>
          <label className="field">Số lượng *<input id="stock-quantity" name="quantity" type="number" required min={1} max={100000} step={1} /></label>
          <label className="field">Ghi chú<input name="note" maxLength={500} /></label>
        </div>
        <div style={{ marginTop: '12px' }}><Button type="submit" size="sm" loading={busy}>Lưu</Button></div>
      </form>

      <div style={{ ...card, padding: 0, overflowX: 'auto' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
          <caption style={{ ...cell, fontWeight: 700 }}>Hàng tại {warehouseName(warehouseId)}</caption>
          <thead style={{ color: '#94a3b8', whiteSpace: 'nowrap' }}>
            <tr>
              <th scope="col" style={cell}>Sản phẩm</th>
              <th scope="col" style={numberCell}>Tồn</th>
              <th scope="col" style={numberCell}>Giữ cho đơn</th>
              <th scope="col" style={numberCell}>Bán được</th>
              <th scope="col" style={cell}>Báo khi còn</th>
            </tr>
          </thead>
          <tbody>
            {visible.length === 0 && <tr><td colSpan={5} style={{ ...cell, color: '#94a3b8' }}>Kho này chưa có hàng.</td></tr>}
            {visible.map((item) => (
              <tr key={item.id} style={{ borderTop: '1px solid rgba(255, 255, 255, 0.08)' }}>
                <td style={cell}>
                  {item.productName} ({item.variantName})
                  <span style={{ display: 'block', fontSize: '12px', color: '#94a3b8' }}>{item.sku}</span>
                </td>
                <td style={numberCell}>{item.stockQuantity}</td>
                <td style={numberCell}>{item.reservedQuantity}</td>
                <td style={{ ...numberCell, fontWeight: 700, color: item.isLowStock ? '#fbbf24' : '#34d399' }}>{item.availableQuantity}</td>
                <td style={cell}>
                  <form className="field" style={{ flexDirection: 'row' }} onSubmit={(e) => submitThreshold(e, item)}>
                    <input name="threshold" type="number" required min={0} max={100000} step={1} defaultValue={item.lowStockThreshold} aria-label={`Ngưỡng cảnh báo của ${item.sku}`} style={{ width: '84px', padding: '6px 10px' }} />
                    <Button type="submit" variant="ghost" size="sm" disabled={busy} aria-label={`Lưu ngưỡng của ${item.sku}`}>Lưu</Button>
                  </form>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
};
