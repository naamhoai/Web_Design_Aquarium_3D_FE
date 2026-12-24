import React, { useState } from 'react';
import { api } from '../services/api';
import { Button } from './Button';
import { toast } from './Toast';

/** Shop tạo kho đầu tiên; chưa có kho thì chưa nhập hàng được. */
export const WarehouseForm: React.FC<{ onCreated: () => void }> = ({ onCreated }) => {
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const value = (name: string) => String(form.get(name)).trim();
    setBusy(true);
    const res = await api.createWarehouse({
      name: value('name'),
      code: value('code').toUpperCase(),
      warehouseType: value('warehouseType'),
      address: value('address'),
      district: value('district'),
      city: value('city'),
      contactPhone: value('contactPhone'),
    });
    setBusy(false);
    if (!res.success) {
      toast({ kind: 'danger', message: res.message ?? 'Không tạo được kho.' });
      return;
    }
    toast({ kind: 'success', message: 'Đã tạo kho, giờ bạn nhập hàng được.' });
    onCreated();
  };

  return (
    <form onSubmit={submit} aria-label="Tạo kho" style={{ background: 'rgba(15, 23, 42, 0.6)', border: '1px solid rgba(255, 255, 255, 0.08)', borderRadius: '14px', padding: '16px' }}>
      <p style={{ color: '#94a3b8', fontSize: '14px', marginBottom: '12px' }}>Shop chưa có kho nào. Hãy tạo kho để bắt đầu nhập hàng.</p>
      <div className="field-grid">
        <label className="field">Tên kho *<input name="name" required maxLength={200} pattern=".*\S.*" title="Nhập tên kho" /></label>
        <label className="field">Mã kho *<input name="code" required pattern="[A-Za-z0-9\-]{3,50}" title="Từ 3 đến 50 ký tự, gồm chữ không dấu, số và dấu gạch ngang" placeholder="KHO-DANANG-01" /></label>
        <label className="field">
          Loại kho
          <select name="warehouseType">
            <option value="SHOWROOM">Cửa hàng trưng bày</option>
            <option value="CENTRAL_HUB">Kho tổng</option>
            <option value="LIVESTOCK_FARM">Trại cá</option>
          </select>
        </label>
        <label className="field">Địa chỉ *<input name="address" required maxLength={500} pattern=".*\S.*" title="Nhập địa chỉ" /></label>
        <label className="field">Quận, huyện *<input name="district" required maxLength={100} pattern=".*\S.*" title="Nhập quận, huyện" /></label>
        <label className="field">Tỉnh, thành phố *<input name="city" required maxLength={100} pattern=".*\S.*" title="Nhập tỉnh, thành phố" /></label>
        <label className="field">Số điện thoại<input name="contactPhone" type="tel" pattern="(\+84|0)[0-9]{9,10}" title="Bắt đầu bằng 0 hoặc +84, ví dụ 0901234567" /></label>
      </div>
      <div style={{ marginTop: '12px' }}><Button type="submit" size="sm" loading={busy}>Tạo kho</Button></div>
    </form>
  );
};
