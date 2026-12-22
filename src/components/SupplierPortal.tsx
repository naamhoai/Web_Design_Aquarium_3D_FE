import React from 'react';
import { SupplierOrders } from './SupplierOrders';

/** Trang dành cho tài khoản SUPPLIER. Server tự xác định shop từ JWT, client không gửi mã shop. */
export const SupplierPortal: React.FC = () => (
  <div className="container" style={{ minHeight: '100vh', padding: '32px 24px 64px' }}>
    <h1 style={{ fontSize: '26px', fontWeight: 800, fontFamily: 'var(--font-heading)', marginBottom: '20px' }}>Kênh người bán</h1>
    <SupplierOrders />
  </div>
);
