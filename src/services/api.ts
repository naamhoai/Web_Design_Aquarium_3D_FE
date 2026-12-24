/**
 * API client cho nền tảng Bể Cá 3D — mọi request đi qua API Gateway (mặc định http://localhost:8080).
 *
 * Mô hình phiên đăng nhập (an toàn trước XSS):
 *  - Access token (JWT, sống 15 phút) CHỈ lưu trong bộ nhớ JS, không ghi vào localStorage.
 *  - Refresh token nằm trong cookie HttpOnly do server đặt → JavaScript không đọc được.
 *  - Khi tải lại trang hoặc access token hết hạn, client gọi /auth/refresh để lấy token mới.
 *  - Mọi request gửi header X-Aquarium-Client (server dùng để chống CSRF cho endpoint dùng cookie).
 */

export interface ApiResponse<T> {
  success: boolean;
  code: number;
  message?: string;
  data: T;
  timestamp?: string;
}

/** Kết quả chuẩn hóa trả về cho UI. */
export interface ApiResult<T> {
  success: boolean;
  data?: T;
  message?: string;
  status?: number;
  fieldErrors?: Record<string, string>;
}

export interface SpringPage<T> {
  content: T[];
  page?: { size: number; number: number; totalElements: number; totalPages: number };
}

export interface BackendProduct {
  id: string;
  supplierId: string;
  storeName?: string;
  storeRating?: number;
  storeReviewCount?: number;
  categoryId: number;
  name: string;
  slug: string;
  sku: string;
  shortDescription?: string;
  basePrice: number;
  isCombo?: boolean;
  is3dCustomizable?: boolean;
  isLivestock?: boolean;
  isFragileGlass?: boolean;
  status: string;
  totalSales?: number;
  rating?: number;
  reviewCount?: number;
  thumbnailUrl?: string;
  /** SKU dùng để đặt hàng — giá thật do server tính lại khi checkout. */
  defaultVariantId?: string;
  defaultVariantSku?: string;
  price?: number;
  originalPrice?: number;
  /** Các biến thể đang bán, biến thể mặc định đứng đầu. */
  variants?: { sku: string; name: string; price: number; originalPrice?: number | null; inStock?: boolean }[];
}

export interface BackendCategory {
  id: number;
  parentId?: number;
  name: string;
  slug: string;
  description?: string;
  iconUrl?: string;
  level: number;
}

export interface BomLayerItem {
  layerIndex: number;
  layerName: string;
  componentVariantId: string;
  componentName: string;
  sku: string;
  price: number;
  isRequired: boolean;
  canSwap: boolean;
  asset3dUrl?: string;
  boundingBox?: string;
}

export interface ExplodedBom {
  comboProductId: string;
  comboName: string;
  comboSku: string;
  totalPrice: number;
  layers: BomLayerItem[];
}

export interface UserDesignResponse {
  id: string;
  userId: string;
  name: string;
  shareSlug: string;
  shareUrl: string;
  thumbnailUrl?: string;
  tankDimensions?: string;
  sceneData?: string;
  bomSnapshot?: string;
  totalPrice: number;
  isPublic: boolean;
  viewCount: number;
  likeCount: number;
  createdAt?: string;
}

export interface DesignComponent {
  sku: string;
  quantity: number;
}

export interface SaveDesignPayload {
  name: string;
  tankDimensions: string;
  sceneData: string;
  /** Linh kiện theo SKU — server tự tính tổng giá. */
  components: DesignComponent[];
  isPublic?: boolean;
}

export type UserRole = 'CUSTOMER' | 'SUPPLIER' | 'ADMIN' | 'TECHNICIAN';

export interface UserProfile {
  id: string;
  email: string;
  fullName: string;
  phone?: string;
  avatarUrl?: string;
  role: UserRole;
  status: string;
  emailVerified?: boolean;
}

export interface AuthResponse {
  accessToken: string;
  tokenType: string;
  expiresIn: number;
  user: UserProfile;
}

export interface LoginPayload {
  email: string;
  password: string;
}

export interface RegisterPayload {
  email: string;
  password: string;
  fullName: string;
  phone?: string;
}

/** Phương thức thanh toán backend hỗ trợ. "Chuyển khoản VietQR" = BANK_TRANSFER. */
export type PaymentMethod = 'COD' | 'BANK_TRANSFER';

export interface ShippingAddress {
  recipientName: string;
  phone: string;
  addressLine: string;
  ward?: string;
  district?: string;
  city?: string;
}

/** Địa chỉ trong sổ địa chỉ của tài khoản. */
export interface SavedAddress extends ShippingAddress {
  id: string;
  district: string;
  city: string;
  isDefault: boolean;
}

export interface OrderQuote {
  groups: { items: { sku: string; productName: string; quantity: number; availableQuantity: number; inStock: boolean }[] }[];
  subtotal: number;
  shippingFee: number;
  total: number;
  unavailableSkus: string[];
  orderable: boolean;
}

export interface CheckoutPayload {
  /** Giá/phí ship do server tính — client chỉ gửi SKU và số lượng. */
  items: { sku: string; quantity: number }[];
  paymentMethod: PaymentMethod;
  shippingAddress: ShippingAddress;
  customerNotes?: string;
}

export interface OrderItemResponse {
  id: string;
  subOrderId: string;
  productVariantId: string;
  sku: string;
  productName: string;
  variantName: string;
  price: number;
  quantity: number;
  subtotal: number;
  isLivestock?: boolean;
  isFragileGlass?: boolean;
}

export interface SubOrderResponse {
  id: string;
  orderId: string;
  supplierId: string;
  storeName?: string;
  subtotal: number;
  shippingFee: number;
  status: string;
  createdAt?: string;
  items: OrderItemResponse[];
}

export interface OrderResponseData {
  id: string;
  orderNumber: string;
  userId: string;
  totalAmount: number;
  shippingFee: number;
  discountAmount: number;
  finalAmount: number;
  status: string;
  paymentMethod: PaymentMethod | string;
  paymentStatus: string;
  shippingAddress: string;
  customerNotes?: string;
  createdAt: string;
  subOrders: SubOrderResponse[];
  /** Chỉ có ở đơn chuyển khoản đang chờ tiền; quá hạn thì đơn tự hủy. */
  paymentDueAt?: string | null;
  /** Chỉ có ở đơn chuyển khoản đã nhận tiền mà có phần bị hủy. */
  refundedAmount?: number | null;
  refundDue?: number | null;
  /** Chỉ có trong danh sách đã xác nhận của admin. */
  bankTransactionCode?: string | null;
}

export interface AppNotification {
  id: string;
  message: string;
  /** Việc của shop, bấm vào thì mở Kênh người bán. */
  forShop: boolean;
  read: boolean;
  createdAt: string;
}

export interface Review {
  rating: number;
  comment?: string | null;
  author: string;
  createdAt: string;
}

/** targetId là id dòng hàng (đánh giá sản phẩm) hoặc id shop (đánh giá shop). */
export interface MyReview {
  targetId: string;
  rating: number;
  comment?: string | null;
}

export type ClaimType = 'DOA_LIVE_FISH' | 'GLASS_LEAK_5YR' | 'EQUIPMENT_DEFECT' | 'PLANT_MELTED';

export interface Claim {
  id: string;
  orderItemId: string;
  orderNumber: string;
  storeName: string;
  productName: string;
  variantName: string;
  claimType: ClaimType;
  quantity: number;
  amount: number;
  reason: string;
  proofUrl: string;
  /** APPROVED: đã đồng ý hoàn tiền nhưng sàn chưa chuyển trả. */
  status: 'PENDING' | 'APPROVED' | 'REJECTED' | 'REFUNDED' | 'REPLACED';
  resolutionNotes?: string;
  createdAt: string;
  /** Chỉ có khi shop hoặc admin xem. */
  shippingAddress?: string;
  paymentMethod?: string;
}

/** Đơn con nhìn từ phía shop: thêm địa chỉ giao, cách thanh toán và tiền shop nhận. */
export interface SupplierOrder extends SubOrderResponse {
  orderNumber: string;
  shippingAddress: string;
  customerNotes?: string;
  paymentMethod: PaymentMethod | string;
  paymentStatus: string;
  commissionAmount: number;
  payoutAmount: number;
}

export interface SupplierVariant {
  id: string;
  sku: string;
  name: string;
  price: number;
  originalPrice?: number | null;
  isActive: boolean;
}

/** Sản phẩm nhìn từ phía shop: gồm cả biến thể đã ngừng bán. */
export interface SupplierProduct {
  id: string;
  categoryId: number;
  name: string;
  shortDescription?: string | null;
  description?: string | null;
  isLivestock?: boolean;
  isFragileGlass?: boolean;
  status: string;
  variants: SupplierVariant[];
  images: { id: string; imageUrl: string; isThumbnail?: boolean }[];
}

export interface ProductPayload {
  name: string;
  categoryId: number;
  shortDescription: string;
  description: string;
  imageUrl: string;
  livestock: boolean;
  fragileGlass: boolean;
}

export interface VariantPayload {
  name: string;
  price: number;
  originalPrice: number | null;
}

export type ShopStatus = 'PENDING' | 'ACTIVE' | 'SUSPENDED' | 'REJECTED';

/** Hồ sơ shop, bản đầy đủ chỉ chủ shop và admin xem được. */
export interface Shop {
  id: string;
  storeName: string;
  slug: string;
  description?: string;
  businessLicense?: string;
  taxCode?: string;
  commissionRate: number;
  status: ShopStatus;
  createdAt: string;
}

export interface Warehouse {
  id: string;
  name: string;
  city: string;
  isActive: boolean;
}

export interface InventoryItem {
  id: string;
  warehouseId: string;
  productVariantId: string;
  stockQuantity: number;
  reservedQuantity: number;
  availableQuantity: number;
  lowStockThreshold: number;
  isLowStock: boolean;
  productName?: string;
  variantName?: string;
  sku?: string;
}

export interface StockChange {
  warehouseId: string;
  productVariantId: string;
  quantity: number;
  note?: string;
}

export interface CompatibilityResult {
  isCompatible: boolean;
  isBioLoadSafe: boolean;
  totalBioLoad: number;
  maxBioLoadCapacity: number;
  warnings: string[];
  recommendedPhRange: string;
  recommendedTempRange: string;
}

export const API_BASE_URL: string = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8080/api/v1';
const DEFAULT_TIMEOUT_MS = 8000;
const CLIENT_HEADER = { 'X-Aquarium-Client': 'web' };
/** Chỉ là "gợi ý" có phiên cũ để thử khôi phục khi tải trang — KHÔNG chứa token. */
const SESSION_HINT_KEY = 'aquarium_session_hint';
/** Khóa cũ lưu token trong localStorage (phiên bản trước) — xóa bỏ khi khởi động. */
const LEGACY_KEYS = ['aquarium_access_token', 'aquarium_user_profile'];

// ------------------------------------------------------------------ Trạng thái phiên (trong bộ nhớ)

let accessToken: string | null = null;
let accessTokenExpiresAt = 0;
let currentUser: UserProfile | null = null;
let refreshInFlight: Promise<boolean> | null = null;
const listeners = new Set<(user: UserProfile | null) => void>();

function safeStorage(action: (s: Storage) => void) {
  try {
    action(localStorage);
  } catch {
    /* trình duyệt chặn storage — bỏ qua */
  }
}

safeStorage((s) => LEGACY_KEYS.forEach((k) => s.removeItem(k)));

function setSession(auth: AuthResponse) {
  accessToken = auth.accessToken;
  accessTokenExpiresAt = Date.now() + Math.max(30, auth.expiresIn - 30) * 1000;
  currentUser = auth.user;
  safeStorage((s) => s.setItem(SESSION_HINT_KEY, '1'));
  listeners.forEach((cb) => cb(currentUser));
}

function clearSession() {
  const hadUser = currentUser !== null;
  accessToken = null;
  accessTokenExpiresAt = 0;
  currentUser = null;
  safeStorage((s) => s.removeItem(SESSION_HINT_KEY));
  if (hadUser) listeners.forEach((cb) => cb(null));
}

// ------------------------------------------------------------------ HTTP helpers

async function rawFetch(path: string, init: RequestInit = {}, timeoutMs = DEFAULT_TIMEOUT_MS, withAuth = true): Promise<Response> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);
  const method = (init.method || 'GET').toUpperCase();
  const headers: Record<string, string> = {
    // Header chống CSRF chỉ cần cho request thay đổi dữ liệu; GET ẩn danh không cần → tránh preflight thừa
    ...(method === 'GET' ? {} : CLIENT_HEADER),
    ...((init.headers as Record<string, string>) || {}),
  };
  if (init.body !== undefined) headers['Content-Type'] = 'application/json';
  if (withAuth && accessToken) headers['Authorization'] = `Bearer ${accessToken}`;
  try {
    return await fetch(path.startsWith('http') ? path : API_BASE_URL + path, {
      ...init,
      headers,
      credentials: 'include', // cần để trình duyệt nhận/gửi cookie refresh (HttpOnly)
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timeoutId);
  }
}

/** Làm mới access token bằng cookie refresh. Gộp các lời gọi đồng thời thành một (single-flight). */
function refreshAccessToken(): Promise<boolean> {
  if (!refreshInFlight) {
    refreshInFlight = (async () => {
      try {
        const res = await rawFetch('/auth/refresh', { method: 'POST' }, DEFAULT_TIMEOUT_MS, false);
        if (!res.ok) {
          clearSession();
          return false;
        }
        const json: ApiResponse<AuthResponse> = await res.json();
        setSession(json.data);
        return true;
      } catch {
        return false;
      } finally {
        refreshInFlight = null;
      }
    })();
  }
  return refreshInFlight;
}

async function toResult<T>(res: Response): Promise<ApiResult<T>> {
  let json: Partial<ApiResponse<unknown>> | null = null;
  try {
    json = await res.json();
  } catch {
    json = null;
  }
  if (res.ok && json?.success !== false) {
    return { success: true, data: json?.data as T, status: res.status, message: json?.message };
  }
  const fieldErrors = json && json.data && typeof json.data === 'object' && !Array.isArray(json.data)
    ? (json.data as Record<string, string>)
    : undefined;
  let message = json?.message;
  if (!message) {
    message = res.status === 429 ? 'Bạn thao tác quá nhanh, vui lòng thử lại sau ít phút' : `Lỗi máy chủ (${res.status})`;
  }
  if (fieldErrors && Object.keys(fieldErrors).length > 0) {
    message = `${message}: ${Object.values(fieldErrors)[0]}`;
  }
  return { success: false, status: res.status, message, fieldErrors };
}

/**
 * Gọi API có kèm access token (nếu có). Hết hạn → tự làm mới rồi thử lại đúng 1 lần.
 * requireAuth=true: chưa đăng nhập thì trả lỗi 401 ngay, không gọi mạng.
 */
async function request<T>(path: string, init: RequestInit = {}, options: { requireAuth?: boolean; timeoutMs?: number } = {}): Promise<ApiResult<T>> {
  try {
    if (accessToken && Date.now() >= accessTokenExpiresAt) {
      await refreshAccessToken();
    }
    if (options.requireAuth && !accessToken) {
      return { success: false, status: 401, message: 'Vui lòng đăng nhập để tiếp tục' };
    }
    let res = await rawFetch(path, init, options.timeoutMs);
    if (res.status === 401 && accessToken) {
      const refreshed = await refreshAccessToken();
      if (refreshed) res = await rawFetch(path, init, options.timeoutMs);
    }
    return await toResult<T>(res);
  } catch (err) {
    const aborted = err instanceof DOMException && err.name === 'AbortError';
    return {
      success: false,
      message: aborted ? 'Máy chủ phản hồi quá chậm, vui lòng thử lại' : 'Không thể kết nối tới máy chủ (API Gateway)',
    };
  }
}

const json = (body: unknown): RequestInit['body'] => JSON.stringify(body);

// ------------------------------------------------------------------ Public API

export const api = {
  /** Đăng ký nghe thay đổi phiên (đăng nhập / đăng xuất / hết phiên). Trả về hàm hủy. */
  onSessionChange(cb: (user: UserProfile | null) => void): () => void {
    listeners.add(cb);
    return () => listeners.delete(cb);
  },

  getCurrentUser(): UserProfile | null {
    return currentUser;
  },

  /** Khôi phục phiên khi tải trang (dùng cookie refresh HttpOnly). */
  async restoreSession(): Promise<UserProfile | null> {
    let hasHint = false;
    safeStorage((s) => {
      hasHint = s.getItem(SESSION_HINT_KEY) === '1';
    });
    if (!hasHint) return null;
    const ok = await refreshAccessToken();
    return ok ? currentUser : null;
  },

  /** Lấy lại phiên để nhận vai trò mới, ví dụ sau khi shop được duyệt. */
  async refreshSession(): Promise<UserProfile | null> {
    return (await refreshAccessToken()) ? currentUser : null;
  },

  async checkHealth(): Promise<boolean> {
    try {
      const res = await rawFetch('/categories', { method: 'GET' }, 2500, false);
      return res.ok;
    } catch {
      return false;
    }
  },

  async login(payload: LoginPayload): Promise<ApiResult<AuthResponse>> {
    const result = await request<AuthResponse>('/auth/login', { method: 'POST', body: json(payload) });
    if (result.success && result.data) setSession(result.data);
    return result;
  },

  async register(payload: RegisterPayload): Promise<ApiResult<AuthResponse>> {
    const result = await request<AuthResponse>('/auth/register', { method: 'POST', body: json(payload) });
    if (result.success && result.data) setSession(result.data);
    return result;
  },

  async logout(): Promise<void> {
    try {
      await rawFetch('/auth/logout', { method: 'POST' }, 4000, false);
    } catch {
      /* vẫn xóa phiên phía client dù server không phản hồi */
    }
    clearSession();
  },

  getProfile(): Promise<ApiResult<UserProfile>> {
    return request<UserProfile>('/auth/me', {}, { requireAuth: true });
  },

  async updateProfile(payload: { fullName: string; phone: string }): Promise<ApiResult<UserProfile>> {
    const result = await request<UserProfile>('/account/profile', { method: 'PATCH', body: json(payload) }, { requireAuth: true });
    if (result.success && result.data) {
      currentUser = result.data;
      listeners.forEach((cb) => cb(currentUser));
    }
    return result;
  },

  /** Server thu hồi mọi phiên cũ và trả phiên mới cho thiết bị này. */
  async changePassword(payload: { currentPassword: string; newPassword: string }): Promise<ApiResult<AuthResponse>> {
    const result = await request<AuthResponse>('/account/password', { method: 'PUT', body: json(payload) }, { requireAuth: true });
    if (result.success && result.data) setSession(result.data);
    return result;
  },

  async getCategories(): Promise<BackendCategory[] | null> {
    const result = await request<BackendCategory[]>('/categories');
    return result.success && result.data ? result.data : null;
  },

  async getProducts(params?: { categoryId?: number; page?: number; size?: number }): Promise<BackendProduct[] | null> {
    const query = new URLSearchParams();
    if (params?.categoryId) query.set('categoryId', String(params.categoryId));
    if (params?.page !== undefined) query.set('page', String(params.page));
    query.set('size', String(params?.size || 20));
    const result = await request<SpringPage<BackendProduct>>(`/products?${query.toString()}`);
    return result.success && result.data ? result.data.content : null;
  },

  /** Tìm và lọc sản phẩm trang cửa hàng; tham số trống được bỏ qua. */
  searchProducts(params: { keyword?: string; categoryId?: number; excludeCategoryId?: number; supplierId?: string; sortBy?: string; direction?: string; page: number; size: number }): Promise<ApiResult<SpringPage<BackendProduct>>> {
    const query = new URLSearchParams();
    Object.entries(params).forEach(([key, value]) => { if (value !== undefined && value !== '') query.set(key, String(value)); });
    return request<SpringPage<BackendProduct>>(`/products?${query}`);
  },

  async get3DCombos(): Promise<BackendProduct[] | null> {
    const result = await request<BackendProduct[]>('/products/3d-combos');
    return result.success && result.data ? result.data : null;
  },

  async getExplodedBom(productIdOrSku: string): Promise<ExplodedBom | null> {
    const result = await request<ExplodedBom>(`/3d/boms/${encodeURIComponent(productIdOrSku)}/exploded-view`);
    return result.success && result.data ? result.data : null;
  },

  async checkCompatibility(speciesIds: number[], tankVolumeLiters: number, quantities: Record<number, number>): Promise<CompatibilityResult | null> {
    const result = await request<CompatibilityResult>('/3d/biology/check-compatibility', {
      method: 'POST',
      body: json({ speciesIds, tankVolumeLiters, quantities }),
    });
    return result.success && result.data ? result.data : null;
  },

  save3DDesign(payload: SaveDesignPayload): Promise<ApiResult<UserDesignResponse>> {
    return request<UserDesignResponse>('/3d/designs', { method: 'POST', body: json(payload) }, { requireAuth: true });
  },

  async getDesignBySlug(slug: string): Promise<UserDesignResponse | null> {
    if (!/^design-[a-f0-9]{8,32}$/.test(slug)) return null;
    const result = await request<UserDesignResponse>(`/3d/designs/share/${slug}`);
    return result.success && result.data ? result.data : null;
  },

  checkoutOrder(payload: CheckoutPayload): Promise<ApiResult<OrderResponseData>> {
    return request<OrderResponseData>('/orders/checkout', { method: 'POST', body: json(payload) }, { requireAuth: true, timeoutMs: 15000 });
  },

  getOrderById(orderId: string): Promise<ApiResult<OrderResponseData>> {
    return request<OrderResponseData>(`/orders/${encodeURIComponent(orderId)}`, {}, { requireAuth: true });
  },

  getOrderByNumber(orderNumber: string): Promise<ApiResult<OrderResponseData>> {
    return request<OrderResponseData>(`/orders/number/${encodeURIComponent(orderNumber)}`, {}, { requireAuth: true });
  },

  getMyOrders(): Promise<ApiResult<OrderResponseData[]>> {
    return request<OrderResponseData[]>('/orders/me', {}, { requireAuth: true });
  },

  cancelOrder(orderId: string): Promise<ApiResult<OrderResponseData>> {
    return request<OrderResponseData>(`/orders/${encodeURIComponent(orderId)}/cancel`, { method: 'POST' }, { requireAuth: true });
  },

  getTransfersToHandle(): Promise<ApiResult<OrderResponseData[]>> {
    return request<OrderResponseData[]>('/orders/payments/pending', {}, { requireAuth: true });
  },

  confirmPayment(orderId: string, transactionCode: string): Promise<ApiResult<OrderResponseData>> {
    return request<OrderResponseData>(`/orders/${encodeURIComponent(orderId)}/confirm-payment`, { method: 'POST', body: json({ transactionCode }) }, { requireAuth: true });
  },

  getConfirmedTransfers(): Promise<ApiResult<OrderResponseData[]>> {
    return request<OrderResponseData[]>('/orders/payments/confirmed', {}, { requireAuth: true });
  },

  voidPayment(orderId: string): Promise<ApiResult<OrderResponseData>> {
    return request<OrderResponseData>(`/orders/${encodeURIComponent(orderId)}/void-payment`, { method: 'POST' }, { requireAuth: true });
  },

  confirmRefund(orderId: string, amount: number): Promise<ApiResult<OrderResponseData>> {
    return request<OrderResponseData>(`/orders/${encodeURIComponent(orderId)}/confirm-refund`, { method: 'POST', body: json({ amount }) }, { requireAuth: true });
  },

  getSupplierOrders(): Promise<ApiResult<SupplierOrder[]>> {
    return request<SupplierOrder[]>('/sub-orders/mine', {}, { requireAuth: true });
  },

  updateSupplierOrderStatus(subOrderId: string, status: string): Promise<ApiResult<SupplierOrder>> {
    return request<SupplierOrder>(`/sub-orders/${encodeURIComponent(subOrderId)}/status`, { method: 'PATCH', body: json({ status }) }, { requireAuth: true });
  },

  getNotifications(): Promise<ApiResult<AppNotification[]>> {
    return request<AppNotification[]>('/orders/notifications', {}, { requireAuth: true });
  },

  markNotificationsRead(upTo: string): Promise<ApiResult<void>> {
    return request<void>(`/orders/notifications/read?upTo=${encodeURIComponent(upTo)}`, { method: 'POST' }, { requireAuth: true });
  },

  getReviews(kind: 'product' | 'shop', id: string): Promise<ApiResult<Review[]>> {
    return request<Review[]>(`/${kind === 'shop' ? 'suppliers' : 'products'}/${encodeURIComponent(id)}/reviews`);
  },

  getMyReviews(): Promise<ApiResult<MyReview[]>> {
    return request<MyReview[]>('/orders/reviews/me', {}, { requireAuth: true });
  },

  /** id là dòng hàng khi đánh giá sản phẩm, là đơn con khi đánh giá shop. Gửi lại là sửa bài cũ. */
  saveReview(kind: 'product' | 'shop', id: string, payload: { rating: number; comment: string }): Promise<ApiResult<void>> {
    return request<void>(`/orders/${kind === 'shop' ? 'shops' : 'items'}/${encodeURIComponent(id)}/review`, { method: 'PUT', body: json(payload) }, { requireAuth: true });
  },

  createClaim(payload: { orderItemId: string; claimType: ClaimType; quantity: number; reason: string; proofUrl: string }): Promise<ApiResult<Claim>> {
    return request<Claim>('/orders/claims', { method: 'POST', body: json(payload) }, { requireAuth: true });
  },

  getMyClaims(): Promise<ApiResult<Claim[]>> {
    return request<Claim[]>('/orders/claims/me', {}, { requireAuth: true });
  },

  /** Shop: khiếu nại về hàng của mình. Admin: mọi khiếu nại chưa xong. */
  getReceivedClaims(): Promise<ApiResult<Claim[]>> {
    return request<Claim[]>('/orders/claims', {}, { requireAuth: true });
  },

  resolveClaim(id: string, status: 'APPROVED' | 'REPLACED' | 'REJECTED', notes: string): Promise<ApiResult<Claim>> {
    return request<Claim>(`/orders/claims/${encodeURIComponent(id)}/resolve`, { method: 'POST', body: json({ status, notes }) }, { requireAuth: true });
  },

  confirmClaimRefund(id: string): Promise<ApiResult<Claim>> {
    return request<Claim>(`/orders/claims/${encodeURIComponent(id)}/refund`, { method: 'POST' }, { requireAuth: true });
  },

  getSupplierProducts(): Promise<ApiResult<SupplierProduct[]>> {
    return request<SupplierProduct[]>('/products/mine', {}, { requireAuth: true });
  },

  createProduct(payload: ProductPayload & { variant: VariantPayload & { sku: string } }): Promise<ApiResult<SupplierProduct>> {
    return request<SupplierProduct>('/products', { method: 'POST', body: json(payload) }, { requireAuth: true });
  },

  updateProduct(id: string, payload: ProductPayload): Promise<ApiResult<SupplierProduct>> {
    return request<SupplierProduct>(`/products/${encodeURIComponent(id)}`, { method: 'PUT', body: json(payload) }, { requireAuth: true });
  },

  setProductActive(id: string, active: boolean): Promise<ApiResult<SupplierProduct>> {
    return request<SupplierProduct>(`/products/${encodeURIComponent(id)}/toggle-active?active=${active}`, { method: 'PATCH' }, { requireAuth: true });
  },

  addVariant(productId: string, payload: VariantPayload & { sku: string }): Promise<ApiResult<SupplierProduct>> {
    return request<SupplierProduct>(`/products/${encodeURIComponent(productId)}/variants`, { method: 'POST', body: json(payload) }, { requireAuth: true });
  },

  updateVariant(productId: string, variantId: string, payload: VariantPayload): Promise<ApiResult<SupplierProduct>> {
    return request<SupplierProduct>(`/products/${encodeURIComponent(productId)}/variants/${encodeURIComponent(variantId)}`, { method: 'PUT', body: json(payload) }, { requireAuth: true });
  },

  setVariantActive(productId: string, variantId: string, active: boolean): Promise<ApiResult<SupplierProduct>> {
    return request<SupplierProduct>(`/products/${encodeURIComponent(productId)}/variants/${encodeURIComponent(variantId)}/toggle-active?active=${active}`, { method: 'PATCH' }, { requireAuth: true });
  },

  getMyShop(): Promise<ApiResult<Shop>> {
    return request<Shop>('/suppliers/me', {}, { requireAuth: true });
  },

  registerShop(payload: { storeName: string; slug: string; description: string; businessLicense: string; taxCode: string }): Promise<ApiResult<Shop>> {
    return request<Shop>('/suppliers/register', { method: 'POST', body: json(payload) }, { requireAuth: true });
  },

  /** Admin: mọi shop ở mọi trạng thái. */
  getShops(): Promise<ApiResult<Shop[]>> {
    return request<Shop[]>('/suppliers', {}, { requireAuth: true });
  },

  /** Admin: bỏ trống commissionRate thì giữ hoa hồng cũ. */
  setShopStatus(id: string, status: ShopStatus, commissionRate?: number): Promise<ApiResult<Shop>> {
    const rate = commissionRate === undefined ? '' : `&commissionRate=${commissionRate}`;
    return request<Shop>(`/suppliers/${encodeURIComponent(id)}/status?status=${status}${rate}`, { method: 'PATCH' }, { requireAuth: true });
  },

  async getMyWarehouses(): Promise<ApiResult<Warehouse[]>> {
    const shop = await api.getMyShop();
    if (!shop.success || !shop.data) return { success: false, status: shop.status, message: shop.message };
    return request<Warehouse[]>(`/suppliers/${encodeURIComponent(shop.data.id)}/warehouses`, {}, { requireAuth: true });
  },

  async createWarehouse(payload: { name: string; code: string; warehouseType: string; address: string; district: string; city: string; contactPhone: string }): Promise<ApiResult<Warehouse>> {
    const shop = await api.getMyShop();
    if (!shop.success || !shop.data) return { success: false, status: shop.status, message: shop.message };
    return request<Warehouse>(`/suppliers/${encodeURIComponent(shop.data.id)}/warehouses`, { method: 'POST', body: json(payload) }, { requireAuth: true });
  },

  getWarehouseStock(warehouseId: string): Promise<ApiResult<InventoryItem[]>> {
    return request<InventoryItem[]>(`/inventory/warehouses/${encodeURIComponent(warehouseId)}`, {}, { requireAuth: true });
  },

  changeStock(direction: 'stock-in' | 'stock-out', payload: StockChange): Promise<ApiResult<InventoryItem>> {
    return request<InventoryItem>(`/inventory/${direction}`, { method: 'POST', body: json(payload) }, { requireAuth: true });
  },

  setLowStockThreshold(itemId: string, threshold: number): Promise<ApiResult<InventoryItem>> {
    return request<InventoryItem>(`/inventory/items/${encodeURIComponent(itemId)}/low-stock-threshold?threshold=${threshold}`, { method: 'PATCH' }, { requireAuth: true });
  },

  /** Giá, phí ship và tồn kho hiện tại, cùng công thức với lúc đặt hàng. Không tạo đơn. */
  quoteOrder(items: CheckoutPayload['items']): Promise<ApiResult<OrderQuote>> {
    return request<OrderQuote>('/orders/quote', { method: 'POST', body: json({ items }) });
  },

  getAddresses(): Promise<ApiResult<SavedAddress[]>> {
    return request<SavedAddress[]>('/account/addresses', {}, { requireAuth: true });
  },

  createAddress(address: ShippingAddress): Promise<ApiResult<SavedAddress>> {
    return request<SavedAddress>('/account/addresses', { method: 'POST', body: json(address) }, { requireAuth: true });
  },

  deleteAddress(id: string): Promise<ApiResult<void>> {
    return request<void>(`/account/addresses/${encodeURIComponent(id)}`, { method: 'DELETE' }, { requireAuth: true });
  },

  setDefaultAddress(id: string): Promise<ApiResult<SavedAddress>> {
    return request<SavedAddress>(`/account/addresses/${encodeURIComponent(id)}/default`, { method: 'PATCH' }, { requireAuth: true });
  },

  /**
   * Đo độ trễ & trạng thái từng microservice qua Gateway.
   * 401/403 vẫn tính là "online" (service đang chạy, chỉ là endpoint cần đăng nhập).
   */
  async checkServicesTelemetry(): Promise<{
    services: { name: string; serviceId: string; port: number; targetEndpoint: string; online: boolean; latencyMs: number }[];
    overallOnline: boolean;
  }> {
    const checks = [
      { name: 'API Gateway + Catalog', serviceId: 'gateway-service', port: Number(new URL(API_BASE_URL).port), targetEndpoint: '/categories' },
      { name: 'Identity Service (Auth/JWT)', serviceId: 'identity-service', port: 8081, targetEndpoint: '/auth/me' },
      { name: 'Supplier Service (Gian hàng)', serviceId: 'supplier-service', port: 8082, targetEndpoint: '/suppliers/aquaart-hanoi' },
      { name: 'Catalog Service (Sản Phẩm)', serviceId: 'catalog-service', port: 8083, targetEndpoint: '/products?size=1' },
      { name: 'Aquarium 3D Service (BOM & Thiết Kế)', serviceId: 'aquarium-3d-service', port: 8084, targetEndpoint: '/3d/biology/rules' },
      { name: 'Inventory Service (Kho & Trại Cá)', serviceId: 'inventory-service', port: 8085, targetEndpoint: '/inventory/alerts/low-stock' },
      { name: 'Order Service (Đơn Hàng & Giỏ)', serviceId: 'order-service', port: 8086, targetEndpoint: '/orders/me' },
    ];

    const services = await Promise.all(
      checks.map(async (chk) => {
        const start = performance.now();
        try {
          const res = await rawFetch(chk.targetEndpoint, { method: 'GET' }, 3000);
          const latencyMs = Math.round(performance.now() - start);
          const online = res.ok || res.status === 401 || res.status === 403 || res.status === 404;
          return { ...chk, online, latencyMs };
        } catch {
          return { ...chk, online: false, latencyMs: 0 };
        }
      })
    );
    return { services, overallOnline: services.some((s) => s.online) };
  },
};
