import React, { useCallback, useEffect, useState } from 'react';
import { Plus } from 'lucide-react';
import { api, type ApiResult, type BackendCategory, type ProductPayload, type SupplierProduct, type SupplierVariant, type VariantPayload } from '../services/api';
import { vnd } from '../orders';
import { Button } from './Button';
import { Segmented } from './Segmented';
import { toast } from './Toast';

type Filter = 'ALL' | 'ACTIVE' | 'STOPPED';
/** Mỗi lúc chỉ mở một form. */
type Editing =
  | { kind: 'create' }
  | { kind: 'product'; productId: string }
  | { kind: 'addVariant'; productId: string }
  | { kind: 'variant'; productId: string; variantId: string };

const card: React.CSSProperties = { background: 'rgba(15, 23, 42, 0.6)', border: '1px solid rgba(255, 255, 255, 0.08)', borderRadius: '14px', padding: '16px' };
const formStyle: React.CSSProperties = { display: 'flex', flexDirection: 'column', gap: '12px' };
const actions: React.CSSProperties = { display: 'flex', flexWrap: 'wrap', gap: '8px' };
const checkLabel: React.CSSProperties = { display: 'inline-flex', alignItems: 'center', gap: '8px', fontSize: '13px', color: '#cbd5e1' };

const text = (form: FormData, name: string) => String(form.get(name) ?? '').trim();

const readProduct = (form: FormData): ProductPayload => ({
  name: text(form, 'name'),
  categoryId: Number(form.get('categoryId')),
  shortDescription: text(form, 'shortDescription'),
  description: text(form, 'description'),
  imageUrl: text(form, 'imageUrl'),
  livestock: form.has('livestock'),
  fragileGlass: form.has('fragileGlass'),
});

const readVariant = (form: FormData): VariantPayload => ({
  name: text(form, 'variantName'),
  price: Number(form.get('price')),
  originalPrice: text(form, 'originalPrice') ? Number(form.get('originalPrice')) : null,
});

const readSku = (form: FormData) => text(form, 'sku').toUpperCase();

const thumbnailOf = (product?: SupplierProduct) => (product?.images.find((i) => i.isThumbnail) ?? product?.images[0])?.imageUrl;

const ProductFields: React.FC<{ product?: SupplierProduct; categories: BackendCategory[] }> = ({ product, categories }) => (
  <>
    <div className="field-grid">
      <label className="field">Tên sản phẩm *<input name="name" required maxLength={255} defaultValue={product?.name} /></label>
      <label className="field">
        Danh mục *
        <select name="categoryId" required defaultValue={product?.categoryId ?? ''}>
          <option value="" disabled>Chọn danh mục</option>
          {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
      </label>
    </div>
    <label className="field">Mô tả ngắn<input name="shortDescription" maxLength={500} defaultValue={product?.shortDescription ?? ''} /></label>
    <label className="field">Mô tả chi tiết<textarea name="description" rows={4} maxLength={5000} defaultValue={product?.description ?? ''} /></label>
    <label className="field">Đường dẫn ảnh (https)<input name="imageUrl" type="url" pattern="https://.*" title="Đường dẫn bắt đầu bằng https://" maxLength={1000} placeholder="https://…" defaultValue={thumbnailOf(product) ?? ''} /></label>
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px 20px' }}>
      <label style={checkLabel}><input type="checkbox" name="livestock" defaultChecked={product?.isLivestock} />Sinh vật sống</label>
      <label style={checkLabel}><input type="checkbox" name="fragileGlass" defaultChecked={product?.isFragileGlass} />Hàng dễ vỡ</label>
    </div>
  </>
);

/** Có variant => sửa: SKU không đổi được nên không hiện ô nhập. */
const VariantFields: React.FC<{ variant?: SupplierVariant }> = ({ variant }) => (
  <div className="field-grid">
    {!variant && <label className="field">Mã SKU * (không sửa lại được)<input name="sku" required minLength={3} maxLength={50} pattern="[A-Za-z0-9][A-Za-z0-9\-]*" title="Chỉ gồm chữ không dấu, số và dấu gạch ngang" placeholder="DEN-24W-DEN" style={{ textTransform: 'uppercase' }} /></label>}
    <label className="field">Tên biến thể *<input name="variantName" required maxLength={200} placeholder="Màu đen, 24W, 60cm" defaultValue={variant?.name} /></label>
    <label className="field">Giá bán (₫) *<input name="price" type="number" required min={1000} max={1000000000} step={1} defaultValue={variant?.price} /></label>
    <label className="field">Giá gốc (₫), nếu đang giảm giá<input name="originalPrice" type="number" min={1000} max={1000000000} step={1} defaultValue={variant?.originalPrice ?? ''} /></label>
  </div>
);

export const SupplierProducts: React.FC = () => {
  const [products, setProducts] = useState<SupplierProduct[] | null>(null);
  const [categories, setCategories] = useState<BackendCategory[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<Filter>('ALL');
  const [search, setSearch] = useState('');
  const [editing, setEditing] = useState<Editing | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const [res, cats] = await Promise.all([api.getSupplierProducts(), api.getCategories()]);
    if (res.success && res.data) {
      setProducts(res.data);
      setError(null);
    } else {
      setError(res.message ?? 'Không tải được sản phẩm.');
    }
    if (cats) setCategories(cats);
  }, []);

  useEffect(() => { load(); }, [load]);

  /** Gọi API rồi thay đúng sản phẩm vừa đổi. Lỗi thì giữ nguyên form để shop sửa lại. */
  const run = async (call: Promise<ApiResult<SupplierProduct>>, successMessage: string) => {
    setBusy(true);
    const res = await call;
    setBusy(false);
    const saved = res.data;
    if (!res.success || !saved) {
      toast({ kind: 'danger', message: res.message ?? 'Không lưu được sản phẩm.', duration: 6000 });
      return;
    }
    setProducts((prev) => (prev?.some((p) => p.id === saved.id) ? prev.map((p) => (p.id === saved.id ? saved : p)) : [saved, ...(prev ?? [])]));
    setEditing(null);
    toast({ kind: 'success', message: successMessage });
  };

  const submit = (send: (form: FormData) => Promise<ApiResult<SupplierProduct>>, successMessage: string) => (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    run(send(new FormData(e.currentTarget)), successMessage);
  };

  const formButtons = (
    <div style={actions}>
      <Button type="submit" size="sm" loading={busy}>Lưu</Button>
      <Button type="button" variant="secondary" size="sm" disabled={busy} onClick={() => setEditing(null)}>Bỏ qua</Button>
    </div>
  );

  const keyword = search.trim().toLowerCase();
  const visible = (products ?? []).filter((p) =>
    (filter === 'ALL' || (p.status === 'ACTIVE') === (filter === 'ACTIVE'))
    && (!keyword || p.name.toLowerCase().includes(keyword) || p.variants.some((v) => v.sku.toLowerCase().includes(keyword))));

  return (
    <section aria-label="Sản phẩm của shop">
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '12px', alignItems: 'center', marginBottom: '16px' }}>
        <Segmented
          ariaLabel="Lọc sản phẩm"
          value={filter}
          onChange={setFilter}
          options={[{ value: 'ALL', label: 'Tất cả' }, { value: 'ACTIVE', label: 'Đang bán' }, { value: 'STOPPED', label: 'Ngừng bán' }]}
        />
        <div className="field" style={{ flex: '1 1 200px' }}>
          <input type="search" aria-label="Tìm theo tên hoặc SKU" placeholder="Tìm theo tên hoặc SKU" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <Button size="sm" iconLeft={<Plus size={14} />} disabled={busy} onClick={() => setEditing({ kind: 'create' })}>Thêm sản phẩm</Button>
      </div>

      {editing?.kind === 'create' && (
        <form
          style={{ ...card, ...formStyle, marginBottom: '14px' }}
          onSubmit={submit((f) => api.createProduct({ ...readProduct(f), variant: { ...readVariant(f), sku: readSku(f) } }), 'Đã thêm sản phẩm. Nhập kho để khách đặt được hàng.')}
        >
          <h2 style={{ fontSize: '16px' }}>Sản phẩm mới</h2>
          <ProductFields categories={categories} />
          <h3 style={{ fontSize: '14px' }}>Biến thể đầu tiên</h3>
          <VariantFields />
          {formButtons}
        </form>
      )}

      {error && <p role="alert" style={{ color: '#fca5a5', fontSize: '14px' }}>{error} <Button variant="secondary" size="sm" onClick={load}>Thử lại</Button></p>}
      {!products && !error && <p role="status" style={{ color: '#94a3b8', fontSize: '14px' }}>Đang tải sản phẩm…</p>}
      {products && visible.length === 0 && <p style={{ color: '#94a3b8', fontSize: '14px', padding: '32px 0' }}>Không có sản phẩm nào.</p>}

      <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
        {visible.map((product) => {
          const selling = product.status === 'ACTIVE';
          const thumbnail = thumbnailOf(product);
          return (
            <article key={product.id} style={card}>
              {editing?.kind === 'product' && editing.productId === product.id ? (
                <form style={formStyle} onSubmit={submit((f) => api.updateProduct(product.id, readProduct(f)), 'Đã lưu sản phẩm.')}>
                  <ProductFields product={product} categories={categories} />
                  {formButtons}
                </form>
              ) : (
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '12px', alignItems: 'center' }}>
                  {thumbnail && <img src={thumbnail} alt="" loading="lazy" style={{ width: '56px', height: '56px', objectFit: 'cover', borderRadius: '10px' }} />}
                  <div style={{ flex: '1 1 220px' }}>
                    <strong style={{ fontSize: '15px' }}>{product.name}</strong>
                    <span style={{ display: 'block', fontSize: '12px', color: '#94a3b8' }}>
                      {categories.find((c) => c.id === product.categoryId)?.name}
                      {' · '}
                      <span style={{ fontWeight: 700, color: selling ? '#34d399' : '#f87171' }}>{selling ? 'Đang bán' : 'Ngừng bán'}</span>
                    </span>
                  </div>
                  <div style={actions}>
                    <Button variant="secondary" size="sm" disabled={busy} onClick={() => setEditing({ kind: 'product', productId: product.id })}>Sửa</Button>
                    <Button variant={selling ? 'danger' : 'secondary'} size="sm" disabled={busy} onClick={() => run(api.setProductActive(product.id, !selling), selling ? 'Đã ngừng bán sản phẩm.' : 'Đã bán lại sản phẩm.')}>
                      {selling ? 'Ngừng bán' : 'Bán lại'}
                    </Button>
                  </div>
                </div>
              )}

              {product.variants.map((variant) => (
                <div key={variant.id} style={{ borderTop: '1px solid rgba(255, 255, 255, 0.08)', marginTop: '12px', paddingTop: '12px' }}>
                  {editing?.kind === 'variant' && editing.variantId === variant.id ? (
                    <form style={formStyle} onSubmit={submit((f) => api.updateVariant(product.id, variant.id, readVariant(f)), 'Đã lưu biến thể.')}>
                      <VariantFields variant={variant} />
                      {formButtons}
                    </form>
                  ) : (
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px 12px', alignItems: 'center', fontSize: '13px' }}>
                      <span style={{ flex: '1 1 220px', opacity: variant.isActive ? 1 : 0.6 }}>
                        {variant.name}
                        <span style={{ display: 'block', fontSize: '12px', color: '#94a3b8' }}>{variant.sku}{!variant.isActive && ' · Ngừng bán'}</span>
                      </span>
                      <span>
                        <strong>{vnd(variant.price)}</strong>
                        {variant.originalPrice != null && <s style={{ marginLeft: '6px', fontSize: '12px', color: '#94a3b8' }}>{vnd(variant.originalPrice)}</s>}
                      </span>
                      <div style={actions}>
                        <Button variant="ghost" size="sm" disabled={busy} aria-label={`Sửa giá biến thể ${variant.sku}`} onClick={() => setEditing({ kind: 'variant', productId: product.id, variantId: variant.id })}>Sửa giá</Button>
                        <Button variant="ghost" size="sm" disabled={busy} aria-label={`${variant.isActive ? 'Ngừng bán' : 'Bán lại'} biến thể ${variant.sku}`} onClick={() => run(api.setVariantActive(product.id, variant.id, !variant.isActive), variant.isActive ? 'Đã ngừng bán biến thể.' : 'Đã bán lại biến thể.')}>
                          {variant.isActive ? 'Ngừng bán' : 'Bán lại'}
                        </Button>
                      </div>
                    </div>
                  )}
                </div>
              ))}

              <div style={{ marginTop: '12px' }}>
                {editing?.kind === 'addVariant' && editing.productId === product.id ? (
                  <form style={formStyle} onSubmit={submit((f) => api.addVariant(product.id, { ...readVariant(f), sku: readSku(f) }), 'Đã thêm biến thể. Nhập kho để khách đặt được hàng.')}>
                    <VariantFields />
                    {formButtons}
                  </form>
                ) : (
                  <Button variant="ghost" size="sm" iconLeft={<Plus size={14} />} disabled={busy} onClick={() => setEditing({ kind: 'addVariant', productId: product.id })}>Thêm biến thể</Button>
                )}
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
};
