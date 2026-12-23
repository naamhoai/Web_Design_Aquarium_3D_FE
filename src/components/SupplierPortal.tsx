import React, { useState } from 'react';
import { ClaimInbox } from './ClaimInbox';
import { Segmented } from './Segmented';
import { SupplierInventory } from './SupplierInventory';
import { SupplierOrders } from './SupplierOrders';
import { SupplierProducts } from './SupplierProducts';

type Tab = 'orders' | 'products' | 'inventory' | 'claims';

/** Trang dành cho tài khoản SUPPLIER. Server tự xác định shop từ JWT, client không gửi mã shop. */
export const SupplierPortal: React.FC = () => {
  const [tab, setTab] = useState<Tab>('orders');
  return (
    <div className="container" style={{ minHeight: '100vh', padding: '32px 24px 64px' }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '12px 24px', marginBottom: '24px' }}>
        <h1 style={{ fontSize: '26px', fontWeight: 800, fontFamily: 'var(--font-heading)' }}>Kênh người bán</h1>
        <Segmented
          ariaLabel="Mục quản lý"
          value={tab}
          onChange={setTab}
          options={[
            { value: 'orders', label: 'Đơn hàng' },
            { value: 'products', label: 'Sản phẩm' },
            { value: 'inventory', label: 'Tồn kho' },
            { value: 'claims', label: 'Khiếu nại' },
          ]}
        />
      </div>
      {tab === 'orders' && <SupplierOrders />}
      {tab === 'products' && <SupplierProducts />}
      {tab === 'inventory' && <SupplierInventory />}
      {tab === 'claims' && <ClaimInbox />}
    </div>
  );
};
