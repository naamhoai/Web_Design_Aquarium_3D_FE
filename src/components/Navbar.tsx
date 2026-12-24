import React, { useState, useEffect } from 'react';
import { Waves, Search, ShoppingCart, Menu, X, Sparkles, User, LogOut, Package, Store } from 'lucide-react';
import { api } from '../services/api';
import { NotificationBell } from './NotificationBell';
import type { UserProfile } from '../services/api';

interface NavbarProps {
  cartCount: number;
  onCartClick: () => void;
  onNavigate: (section: string) => void;
  activeSection: string;
  pageView: 'store' | 'studio' | 'supplier' | 'admin';
  currentUser?: UserProfile | null;
  onOpenAuth?: () => void;
  onLogout?: () => void;
  onOpenOrders?: () => void;
  onOpenProfile?: () => void;
  onOpenTelemetry?: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  cartCount,
  onCartClick,
  onNavigate,
  activeSection,
  pageView,
  currentUser,
  onOpenAuth,
  onLogout,
  onOpenOrders,
  onOpenProfile,
  onOpenTelemetry,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [isLive, setIsLive] = useState<boolean | null>(null);

  useEffect(() => {
    let isMounted = true;
    const refresh = () => {
      // Tab đang ẩn thì không ping (tiết kiệm hạn mức rate-limit dùng chung theo IP)
      if (document.hidden) return;
      api.checkHealth().then((status) => {
        if (isMounted) setIsLive(status);
      });
    };

    refresh();
    const interval = setInterval(refresh, 30000);
    document.addEventListener('visibilitychange', refresh);

    return () => {
      isMounted = false;
      clearInterval(interval);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, []);

  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 16);
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const navLinks = [
    { id: 'home', label: 'Trang Chủ' },
    { id: 'exploded', label: 'Bóc Tách 360°' },
    { id: 'shop', label: 'Cửa Hàng' },
    { id: 'services', label: 'Dịch Vụ' },
    { id: 'customizer', label: 'Studio 3D' },
  ];

  const handleLinkClick = (id: string) => {
    onNavigate(id);
    setIsOpen(false);
  };

  /** Trang làm việc riêng của shop và admin; khách thì mở form đăng ký shop. */
  const portal = currentUser?.role === 'SUPPLIER' ? { id: 'supplier', label: 'Kênh người bán' }
    : currentUser?.role === 'ADMIN' ? { id: 'admin', label: 'Trang quản trị' }
      : currentUser?.role === 'CUSTOMER' ? { id: 'open-shop', label: 'Đăng ký bán hàng' } : null;

  // Thanh trên không đủ chỗ ở điện thoại và máy tính bảng nên các nút tài khoản nằm trong menu
  const drawerItems: { label: string; onClick?: () => void }[] = [
    ...navLinks.map((link) => ({ label: link.label, onClick: () => handleLinkClick(link.id) })),
    ...(portal ? [{ label: portal.label, onClick: () => handleLinkClick(portal.id) }] : []),
    ...(currentUser
      ? [
          { label: 'Đơn hàng của tôi', onClick: onOpenOrders },
          { label: 'Hồ sơ của tôi', onClick: onOpenProfile },
          { label: 'Đăng xuất', onClick: onLogout },
        ]
      : [{ label: 'Đăng Nhập', onClick: onOpenAuth }]),
  ];

  return (
    <nav
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        width: '100%',
        zIndex: 1000,
        height: '72px',
        display: 'flex',
        alignItems: 'center',
        background: scrolled ? '#070c14' : 'rgba(7, 12, 20, 0.85)',
        borderBottom: '1px solid rgba(56, 189, 248, 0.15)',
        boxShadow: scrolled ? '0 4px 24px rgba(0, 0, 0, 0.4)' : 'none',
        transition: 'background 0.35s ease, box-shadow 0.35s ease',
      }}
    >
      <div
        className="container-wide flex align-center justify-between"
        style={{ width: '100%' }}
      >
        {/* Logo & API Status Badge */}
        <div className="flex align-center gap-2" style={{ zIndex: 1002 }}>
          <div
            onClick={() => handleLinkClick('home')}
            className="flex align-center gap-1"
            style={{ cursor: 'pointer' }}
          >
            <Waves size={28} color="#38bdf8" />
            <span
              className="nav-logo"
              style={{
                fontFamily: 'var(--font-heading)',
                fontSize: '22px',
                fontWeight: 800,
                background: 'linear-gradient(90deg, #ffffff 10%, #38bdf8 100%)',
                WebkitBackgroundClip: 'text',
                WebkitTextFillColor: 'transparent',
                letterSpacing: '1px',
              }}
            >
              AquaRealm
            </span>
          </div>

          <div
            className="nav-badge"
            onClick={onOpenTelemetry}
            role="button"
            tabIndex={0}
            title="Bấm để xem trạng thái các microservice backend"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              padding: '4px 10px',
              borderRadius: '20px',
              fontSize: '11px',
              fontWeight: 700,
              letterSpacing: '0.3px',
              background: isLive ? 'rgba(16, 185, 129, 0.12)' : 'rgba(245, 158, 11, 0.12)',
              border: isLive ? '1px solid rgba(16, 185, 129, 0.35)' : '1px solid rgba(245, 158, 11, 0.35)',
              color: isLive ? '#34d399' : '#fbbf24',
              cursor: 'pointer',
              transition: 'all 0.2s ease',
              boxShadow: isLive ? '0 0 12px rgba(16, 185, 129, 0.15)' : 'none',
            }}
          >
            <span
              style={{
                width: '7px',
                height: '7px',
                borderRadius: '50%',
                backgroundColor: isLive ? '#10b981' : '#f59e0b',
                boxShadow: isLive ? '0 0 8px #10b981' : 'none',
              }}
            />
            <span className="nav-status">
              {isLive === null ? 'Đang kết nối...' : isLive ? 'Backend Online' : 'Chế độ Demo'}
            </span>
          </div>
        </div>

        {/* Desktop Links */}
        <div className="hide-mobile nav-links">
          {navLinks.map((link) => {
            const isStudioLink = link.id === 'customizer';
            const isActive = isStudioLink
              ? pageView === 'studio'
              : pageView === 'store' && activeSection === link.id;

            return (
              <button
                key={link.id}
                onClick={() => handleLinkClick(link.id)}
                style={{
                  background: 'transparent',
                  border: 'none',
                  color: isActive ? '#38bdf8' : '#94a3b8',
                  fontSize: '14px',
                  fontWeight: 600,
                  cursor: 'pointer',
                  letterSpacing: '0.3px',
                  padding: '8px 2px',
                  position: 'relative',
                  transition: 'color 0.25s ease',
                }}
              >
                {link.label}
                {isActive && (
                  <div
                    style={{
                      position: 'absolute',
                      bottom: 0,
                      left: 0,
                      width: '100%',
                      height: '2px',
                      background: 'linear-gradient(90deg, #0284c7, #06b6d4)',
                      borderRadius: '2px',
                    }}
                  />
                )}
              </button>
            );
          })}
        </div>

        {/* Actions */}
        <div className="flex align-center gap-2" style={{ zIndex: 1002 }}>
          <button
            type="button"
            className="hide-mobile"
            aria-label="Tìm sản phẩm"
            title="Tìm sản phẩm"
            onClick={() => handleLinkClick('shop')}
            style={{
              background: 'transparent',
              border: 'none',
              color: '#94a3b8',
              cursor: 'pointer',
              padding: '8px',
              borderRadius: '50%',
              transition: 'all 0.2s',
            }}
            onMouseEnter={e => (e.currentTarget.style.color = '#38bdf8')}
            onMouseLeave={e => (e.currentTarget.style.color = '#94a3b8')}
          >
            <Search size={19} />
          </button>

          {/* User Auth Profile / Login Button */}
          {currentUser ? (
            <div
              className="hide-mobile"
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                background: 'rgba(15, 23, 42, 0.85)',
                border: '1px solid rgba(56, 189, 248, 0.3)',
                borderRadius: '24px',
                padding: '4px 12px 4px 6px',
              }}
            >
              <div
                style={{
                  width: '28px',
                  height: '28px',
                  borderRadius: '50%',
                  background: 'linear-gradient(135deg, #0284c7, #06b6d4)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: '12px',
                  fontWeight: 700,
                  color: '#fff',
                }}
              >
                {currentUser.fullName ? currentUser.fullName.charAt(0).toUpperCase() : 'U'}
              </div>
              <button
                type="button"
                onClick={onOpenProfile}
                title="Hồ sơ của tôi"
                aria-label="Hồ sơ của tôi"
                style={{ background: 'transparent', border: 'none', padding: '4px', cursor: 'pointer', fontSize: '13px', fontWeight: 600, color: '#f8fafc' }}
              >
                {currentUser.fullName?.split(' ').slice(-1)[0] || 'Khách'}
              </button>
              {portal && (
                <button
                  type="button"
                  onClick={() => handleLinkClick(portal.id)}
                  title={portal.label}
                  aria-label={portal.label}
                  aria-current={pageView === portal.id ? 'page' : undefined}
                  style={{ background: 'transparent', border: 'none', color: '#34d399', cursor: 'pointer', padding: '4px', display: 'flex', alignItems: 'center' }}
                >
                  <Store size={16} />
                </button>
              )}
              <button
                type="button"
                onClick={onOpenOrders}
                title="Đơn hàng của tôi"
                aria-label="Đơn hàng của tôi"
                style={{ background: 'transparent', border: 'none', color: '#38bdf8', cursor: 'pointer', padding: '4px', display: 'flex', alignItems: 'center' }}
              >
                <Package size={16} />
              </button>
              <button
                type="button"
                onClick={onLogout}
                title="Đăng xuất"
                style={{
                  background: 'transparent',
                  border: 'none',
                  color: '#94a3b8',
                  cursor: 'pointer',
                  padding: '4px',
                  display: 'flex',
                  alignItems: 'center',
                }}
              >
                <LogOut size={14} />
              </button>
            </div>
          ) : (
            <button
              type="button"
              className="hide-mobile"
              onClick={onOpenAuth}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                background: 'rgba(56, 189, 248, 0.1)',
                border: '1px solid rgba(56, 189, 248, 0.25)',
                borderRadius: '20px',
                padding: '8px 14px',
                color: '#f8fafc',
                fontSize: '13px',
                fontWeight: 600,
                cursor: 'pointer',
                transition: 'all 0.2s',
              }}
            >
              <User size={15} color="#38bdf8" />
              <span>Đăng Nhập</span>
            </button>
          )}

          {currentUser && (
            <NotificationBell key={currentUser.id} onOpen={(forShop) => (forShop ? handleLinkClick('supplier') : onOpenOrders?.())} />
          )}

          {/* Cart */}
          <button
            onClick={onCartClick}
            aria-label="Giỏ hàng"
            style={{
              background: 'rgba(56, 189, 248, 0.1)',
              border: '1px solid rgba(56, 189, 248, 0.25)',
              borderRadius: '50%',
              width: '40px',
              height: '40px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
              position: 'relative',
              transition: 'all 0.25s',
            }}
            onMouseEnter={e => {
              (e.currentTarget as HTMLButtonElement).style.background = 'rgba(56, 189, 248, 0.2)';
              (e.currentTarget as HTMLButtonElement).style.borderColor = '#38bdf8';
            }}
            onMouseLeave={e => {
              (e.currentTarget as HTMLButtonElement).style.background = 'rgba(56, 189, 248, 0.1)';
              (e.currentTarget as HTMLButtonElement).style.borderColor = 'rgba(56, 189, 248, 0.25)';
            }}
          >
            <ShoppingCart size={17} color="#f8fafc" />
            {cartCount > 0 && (
              <span
                style={{
                  position: 'absolute',
                  top: '-4px',
                  right: '-4px',
                  background: 'linear-gradient(135deg, #f43f5e, #e11d48)',
                  color: '#fff',
                  borderRadius: '50%',
                  width: '18px',
                  height: '18px',
                  fontSize: '10px',
                  fontWeight: 700,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                {cartCount}
              </span>
            )}
          </button>

          {/* CTA Studio: ẩn với shop và admin để nhường chỗ cho nút trang làm việc, menu vẫn có link Studio 3D */}
          {portal?.id !== 'supplier' && portal?.id !== 'admin' && (
            <button
              onClick={() => handleLinkClick('customizer')}
              className="btn-primary nav-cta flex align-center gap-1"
              style={{ padding: '10px 18px', fontSize: '12px' }}
            >
              <Sparkles size={13} />
              <span>Studio 3D</span>
            </button>
          )}

          {/* Mobile Hamburger */}
          <button
            onClick={() => setIsOpen(!isOpen)}
            aria-label={isOpen ? 'Đóng menu' : 'Mở menu'}
            aria-expanded={isOpen}
            style={{
              background: 'transparent',
              border: 'none',
              color: '#f8fafc',
              cursor: 'pointer',
              display: 'none',
            }}
            className="show-mobile-inline"
          >
            {isOpen ? <X size={22} /> : <Menu size={22} />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {isOpen && (
        <div
          style={{
            position: 'fixed',
            top: '72px',
            left: 0,
            width: '100%',
            height: 'calc(100vh - 72px)',
            background: 'rgba(7, 12, 20, 0.98)',
            borderTop: '1px solid rgba(56, 189, 248, 0.15)',
            zIndex: 1001,
            padding: '32px 24px',
            display: 'flex',
            flexDirection: 'column',
            gap: '20px',
            overflowY: 'auto',
          }}
        >
          {drawerItems.map((item) => (
            <button
              key={item.label}
              onClick={() => {
                setIsOpen(false);
                item.onClick?.();
              }}
              style={{
                background: 'transparent',
                border: 'none',
                color: '#f8fafc',
                fontSize: '20px',
                fontWeight: 700,
                textAlign: 'left',
                padding: '12px 0',
                borderBottom: '1px solid rgba(56, 189, 248, 0.12)',
                cursor: 'pointer',
                fontFamily: 'var(--font-heading)',
              }}
            >
              {item.label}
            </button>
          ))}
          <button
            onClick={() => handleLinkClick('customizer')}
            className="btn-primary flex align-center justify-center gap-1"
            style={{ marginTop: '16px', width: '100%', padding: '14px' }}
          >
            <Sparkles size={16} />
            <span>Vào Phòng Studio 3D</span>
          </button>
        </div>
      )}

      <style>{`
        nav button { white-space: nowrap; }
        .nav-links { display: flex; align-items: center; gap: clamp(14px, 2vw, 32px); }
        @media (max-width: 1400px) { .nav-status { display: none; } }
        @media (max-width: 480px) {
          nav > .container-wide { padding: 0 14px; }
          nav .gap-2 { gap: 8px; }
          .nav-badge { display: none !important; }
          .nav-logo { font-size: 19px !important; letter-spacing: 0.4px !important; }
        }
        /* Trùng với link Studio 3D, nhường chỗ cho các nút tài khoản */
        @media (max-width: 1320px) { .nav-cta { display: none !important; } }
        @media (max-width: 1180px) {
          .hide-mobile { display: none !important; }
          .show-mobile-inline { display: inline-flex !important; }
        }
      `}</style>
    </nav>
  );
};
