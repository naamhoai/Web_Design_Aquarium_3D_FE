import React, { useState } from 'react';
import { User } from 'lucide-react';
import { api, type UserProfile } from '../services/api';
import { Button } from './Button';
import { Modal } from './Modal';
import { toast } from './Toast';

const formStyle: React.CSSProperties = { display: 'flex', flexDirection: 'column', alignItems: 'stretch', gap: '14px' };

/** Hồ sơ của người đang đăng nhập và đổi mật khẩu. */
export const ProfileModal: React.FC<{ user: UserProfile; onClose: () => void }> = ({ user, onClose }) => {
  const [fullName, setFullName] = useState(user.fullName);
  const [phone, setPhone] = useState(user.phone ?? '');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [saving, setSaving] = useState<'profile' | 'password' | null>(null);

  const saveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving('profile');
    const res = await api.updateProfile({ fullName: fullName.trim(), phone: phone.trim() });
    setSaving(null);
    toast(res.success
      ? { kind: 'success', message: 'Đã cập nhật hồ sơ.' }
      : { kind: 'danger', message: res.message ?? 'Không cập nhật được hồ sơ.' });
  };

  const savePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword !== confirmPassword) {
      toast({ kind: 'danger', message: 'Hai lần nhập mật khẩu mới không giống nhau.' });
      return;
    }
    setSaving('password');
    const res = await api.changePassword({ currentPassword, newPassword });
    setSaving(null);
    if (!res.success) {
      toast({ kind: 'danger', message: res.message ?? 'Không đổi được mật khẩu.' });
      return;
    }
    setCurrentPassword('');
    setNewPassword('');
    setConfirmPassword('');
    toast({ kind: 'success', message: 'Đã đổi mật khẩu, các thiết bị khác đã được đăng xuất.' });
  };

  return (
    <Modal title={<><User size={20} color="#38bdf8" /> Hồ sơ của tôi</>} onClose={onClose} maxWidth="480px">
      <form onSubmit={saveProfile} style={formStyle}>
        <label className="field">Email<input type="email" value={user.email} readOnly /></label>
        <label className="field">Họ tên<input required maxLength={150} autoComplete="name" value={fullName} onChange={(e) => setFullName(e.target.value)} /></label>
        <label className="field">Số điện thoại<input type="tel" autoComplete="tel" pattern="(\+84|0)[0-9]{9,10}" title="Bắt đầu bằng 0 hoặc +84, ví dụ 0901234567" value={phone} onChange={(e) => setPhone(e.target.value)} /></label>
        <Button type="submit" loading={saving === 'profile'} disabled={saving !== null}>Lưu hồ sơ</Button>
      </form>

      <form onSubmit={savePassword} style={{ ...formStyle, marginTop: '12px', paddingTop: '20px', borderTop: '1px solid rgba(255, 255, 255, 0.08)' }}>
        <h3 style={{ margin: 0, fontSize: '15px', fontWeight: 700 }}>Đổi mật khẩu</h3>
        {/* Để trình quản lý mật khẩu biết đang đổi cho tài khoản nào */}
        <input type="email" autoComplete="username" value={user.email} readOnly hidden />
        <label className="field">Mật khẩu hiện tại<input type="password" required maxLength={72} autoComplete="current-password" value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} /></label>
        <label className="field">Mật khẩu mới (từ 8 ký tự, có cả chữ và số)<input type="password" required minLength={8} maxLength={72} autoComplete="new-password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} /></label>
        <label className="field">Nhập lại mật khẩu mới<input type="password" required maxLength={72} autoComplete="new-password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} /></label>
        <Button type="submit" variant="secondary" loading={saving === 'password'} disabled={saving !== null}>Đổi mật khẩu</Button>
      </form>
    </Modal>
  );
};
