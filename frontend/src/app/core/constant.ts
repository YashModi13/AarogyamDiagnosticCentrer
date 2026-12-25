export const API_ENV = {
  /**
   * is-local flag (mirrors app.is-local in backend application.properties)
   * true  -> Localhost mode (uses Angular proxy -> http://localhost:8081)
   * false -> Production DNS mode (uses Render Backend DNS URL below)
   */
  isLocal: false,
  LOCAL_BASE_URL: 'http://localhost:8081',
  DNS_BASE_URL: 'https://aarogyam-backend-qfht.onrender.com'
} as const;

export const API_BASE_URL = API_ENV.isLocal ? API_ENV.LOCAL_BASE_URL : API_ENV.DNS_BASE_URL;

export function resolveApiUrl(path: string | null | undefined): string {
  if (!path) return '';
  if (/^https?:\/\//i.test(path) || path.startsWith('data:') || path.startsWith('blob:')) {
    return path;
  }
  const base = API_BASE_URL.replace(/\/+$/, '');
  return path.startsWith('/') ? `${base}${path}` : `${base}/${path}`;
}

export const APP_CONSTANTS = {
  STORAGE_KEYS: {
    CART: 'aarogyam_cart_v1',
    LOCATION: 'aarogyam_location_v3',
    PROMO: 'aarogyam_promo_v1',
    CUSTOMER_PHONE: 'aarogyam_customer_phone_v1'
  },
  REGEX: {
    MOBILE_10: /^[6-9]\d{9}$/,
    PINCODE_6: /^\d{6}$/
  },
  LIMITS: {
    MAX_COMPARE_PACKAGES: 3,
    MAX_RX_FILE_BYTES: 10 * 1024 * 1024,
    MIN_SEARCH_CHARS: 2
  },
  TIMING: {
    API_RETRY_COUNT: 5,
    API_RETRY_DELAY_MS: 2000,
    HERO_SLIDE_MS: 6500,
    SEARCH_DEBOUNCE_MS: 220,
    NOTIFICATION_POLL_MS: 15000
  },
  RX_ACCEPT: '.jpg,.jpeg,.png,.webp,.pdf',
  DEFAULT_CURRENCY: 'INR' as 'INR' | 'USD'
} as const;

export const ADMIN_CONSTANTS = {
  STORAGE_KEYS: {
    TOKEN: 'aarogyam_admin_token',
    USER: 'aarogyam_admin_user'
  },
  WHATSAPP_BASE: 'https://wa.me/',
  COUNTRY_CODE: '91',
  PUBLIC_SITE_URL: '/',
  PAGINATION: {
    DEFAULT_LIMIT: 10,
    PAGE_SIZE_OPTIONS: [5, 10, 20, 50]
  }
} as const;
