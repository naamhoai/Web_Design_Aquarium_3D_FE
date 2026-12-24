# Web_Design_Aquarium_3D_FE

Giao diện web AquaRealm: cửa hàng bể cá thủy sinh và Studio 3D để khách tự thiết kế bể.
Dùng React 19, TypeScript, Vite và React Three Fiber. Backend nằm ở repo `Web_Design_Aquarium_3D_BE`.

## Chạy trên máy dev

1. `npm install`
2. Sao chép `.env.example` thành `.env` và điền các biến bên dưới.
3. `npm run dev`, rồi mở http://localhost:5173

Muốn chạy cả backend lẫn frontend bằng một lệnh, clone hai repo nằm cạnh nhau rồi chạy `start_dev.ps1` trong repo backend.

| Biến | Ý nghĩa |
|---|---|
| `VITE_API_BASE_URL` | Địa chỉ API Gateway, mặc định `http://localhost:8080/api/v1` |
| `VITE_VIETQR_BANK_ID` | Mã ngân hàng theo chuẩn VietQR (MB, VCB, TCB...) |
| `VITE_VIETQR_ACCOUNT_NO` | Số tài khoản nhận chuyển khoản |
| `VITE_VIETQR_ACCOUNT_NAME` | Tên chủ tài khoản |

## Lệnh

| Lệnh | Tác dụng |
|---|---|
| `npm run dev` | Chạy máy chủ phát triển |
| `npm run build` | Kiểm tra kiểu và build vào `dist/` |
| `npm run lint` | Kiểm tra mã bằng Oxlint |
| `npm run preview` | Xem thử bản build |

## Cấu trúc

| Thư mục | Nội dung |
|---|---|
| `src/components/` | Các màn hình: trang chủ, danh mục, giỏ hàng, đặt hàng, đăng nhập, Studio, đăng ký shop (`ShopRegisterModal.tsx`), kênh người bán (`Supplier*.tsx`), trang quản trị (`Admin*.tsx`) |
| `src/studio/` | Studio 3D: dữ liệu bản thiết kế, mô hình dựng bằng code, cảnh 3D, giao diện |
| `src/services/api.ts` | Gọi API qua gateway |
| `src/three/` | Thành phần 3D của phiên bản Studio trước và xem sản phẩm |
| `public/studio-thumbs/` | Ảnh thu nhỏ trong Studio, chụp sẵn bằng `src/studio/thumbnails.ts` |
| `public/videos/` | Video màn hình chào (`intro.mp4`), bể nano và bể bóc tách trên trang chủ |

## Studio 3D

Khách đi qua 5 bước: chọn mẫu, chọn bể, sắp đá, lũa và cây, thả cá, rồi xem trong phòng.
Đồ trang trí kéo thả được trong bể; bản nháp tự lưu trên trình duyệt.

Phím tắt khi đang chọn một món: phím mũi tên để dời, `R` để xoay, `+` và `-` để đổi cỡ, `Delete` để bỏ.
`Ctrl+Z` và `Ctrl+Y` để hoàn tác, làm lại.
