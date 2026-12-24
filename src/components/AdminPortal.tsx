import React, { useState } from 'react';
import { AdminPayments } from './AdminPayments';
import { AdminShops } from './AdminShops';
import { Segmented } from './Segmented';

type Tab = 'payments' | 'shops';

/** Trang dành cho tài khoản ADMIN. */
export const AdminPortal: React.FC = () => {
  const [tab, setTab] = useState<Tab>('payments');
  return (
    <div className="container" style={{ minHeight: '100vh', padding: '32px 24px 64px' }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '12px 24px', marginBottom: '24px' }}>
        <h1 style={{ fontSize: '26px', fontWeight: 800, fontFamily: 'var(--font-heading)' }}>Trang quản trị</h1>
        <Segmented
          ariaLabel="Mục quản trị"
          value={tab}
          onChange={setTab}
          options={[
            { value: 'payments', label: 'Xác nhận thanh toán' },
            { value: 'shops', label: 'Shop' },
          ]}
        />
      </div>
      {tab === 'payments' && <AdminPayments />}
      {tab === 'shops' && <AdminShops />}
    </div>
  );
};
