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

export function resolveWsUrl(path: string): string {
  const httpBase = API_BASE_URL
    ? API_BASE_URL.replace(/\/+$/, '')
    : (typeof window !== 'undefined' ? window.location.origin : '');
  const wsBase = httpBase.replace(/^http/i, 'ws');
  return path.startsWith('/') ? `${wsBase}${path}` : `${wsBase}/${path}`;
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
  LOADER: {
    SHOW_DELAY_MS: 350,
    SKIP_HEADER: 'X-Skip-Loader',
    SKIP_URLS: [
      '/api/test/keep-alive',
      '/api/admin/staff-notifications',
      '/api/notifications'
    ] as string[],
    MESSAGE: 'Please wait...',
    SUB_MESSAGE: 'Loading your view',
    WRITE_MESSAGE: 'Saving changes...',
    WRITE_SUB_MESSAGE: 'Almost done',
    AUTH_LOGIN_MESSAGE: 'Signing you in...',
    AUTH_LOGIN_SUB_MESSAGE: 'Checking your details',
    AUTH_OTP_MESSAGE: 'Verifying code...',
    AUTH_OTP_SUB_MESSAGE: 'Confirming your identity',
    AUTH_RESEND_MESSAGE: 'Sending OTP...',
    AUTH_RESEND_SUB_MESSAGE: 'Check your inbox or phone'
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
  },
  DEFAULTS: {
    THEME_CODE: 'midnight-indigo',
    THEME_NAME: 'Midnight Indigo',
    THEME_MODE: 'LIGHT',
    AVATAR_COLOR: '#4E47B5',
    ROLE_TITLE: 'STAFF CONSOLE',
    EXPORT_FORMAT: 'SQL' as 'SQL' | 'SQL_DATA_ONLY' | 'JSON' | 'CSV_ZIP' | 'XML',
    IMPORT_MODE: 'MERGE' as 'REPLACE' | 'MERGE',
    BACKUP_FILE_PREFIX: 'aarogyam-db-backup-'
  },
  TIMING: {
    STAFF_NOTIFICATION_POLL_MS: 25000,
    WS_PING_MS: 30000,
    WS_RECONNECT_BASE_MS: 2000,
    WS_RECONNECT_MAX_MS: 15000,
    LIVE_TOAST_MS: 5500,
    RESTART_INITIAL_DELAY_MS: 2500,
    RESTART_POLL_INTERVAL_MS: 2000,
    RESTART_MAX_ATTEMPTS: 30,
    COPY_FEEDBACK_MS: 2200
  },
  WS_PATHS: {
    STAFF_NOTIFICATIONS: '/ws/staff-notifications'
  },
  LIMITS: {
    MAX_RECENT_NOTIFICATIONS: 30,
    OTP_LENGTH: 6
  },
  REGEX: {
    EMAIL: /^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/,
    MOBILE_10: /^[6-9]\d{9}$/
  },
  CATEGORY_ICONS: {
    BOOKING: '📅',
    ASSIGNMENT: '🧑‍⚕️',
    PRESCRIPTION: '📄',
    SECURITY: '🛡️',
    PROFILE: '👤',
    DEFAULT: '🔔'
  } as Record<string, string>,
  SEVERITY_PILLS: {
    SUCCESS: 'pill-green',
    WARNING: 'pill-amber',
    ERROR: 'pill-red',
    DEFAULT: 'pill-blue'
  } as Record<string, string>,
  STAFF_ROUTES: {
    LOGIN: '/staff/login',
    PROFILE: '/staff/profile'
  },
  AVATAR_PALETTE: [
    '#4E47B5', '#0B7A75', '#2563EB', '#7C3AED',
    '#D97706', '#E53935', '#0F172A', '#DB2777'
  ],
  DB_BACKUP: {
    CORE_SCHEMAS: ['cms', 'catalog', 'orders', 'admin'] as string[],
    IMPORT_ACCEPT: '.sql,.json,.zip,.xml,application/sql,text/plain,application/json,application/zip,application/xml',
    DEFAULT_SQL_OPTIONS: {
      includeDrop: true,
      includeCreate: true,
      includeDelete: false,
      includeInsert: true,
      includeIndexes: true,
      includeForeignKeys: true,
      includeSequences: true,
      includeTransaction: true
    },
    EXPORT_FORMATS: [
      {
        code: 'SQL' as const,
        label: 'Full SQL',
        ext: '.sql',
        desc: 'Default full PostgreSQL dump: DROP TABLE, CREATE SCHEMA/TABLE, constraints, INSERT rows, FOREIGN KEYs, CREATE INDEX & sequence setval().'
      },
      {
        code: 'SQL_DATA_ONLY' as const,
        label: 'SQL Data',
        ext: '.sql',
        desc: 'Data-only SQL script: DELETE FROM + INSERT INTO + sequence setval() (keeps existing schema & indexes).'
      },
      {
        code: 'JSON' as const,
        label: 'JSON',
        ext: '.json',
        desc: 'Portable JSON snapshot supporting MERGE (upsert) and REPLACE imports across Local & Cloud DBs.'
      },
      {
        code: 'CSV_ZIP' as const,
        label: 'CSV ZIP',
        ext: '.zip',
        desc: 'ZIP archive with one UTF-8 CSV file per table (Excel/Sheets ready) + manifest.json for re-import.'
      },
      {
        code: 'XML' as const,
        label: 'XML',
        ext: '.xml',
        desc: 'Structured XML archive of all tables & rows with Base64 binary values for archival & import.'
      }
    ]
  },
  RBAC_KEYS: {
    PAGES: [
      'OVERVIEW', 'BOOKINGS', 'MESSAGES', 'PRESCRIPTIONS', 'INQUIRIES',
      'PACKAGES', 'TESTS', 'CATEGORIES', 'OFFERS',
      'CMS_SECTIONS', 'CMS_SETTINGS', 'CMS_CONTENT', 'USERS', 'AUDIT_LOGS', 'DB_BACKUP'
    ] as string[],
    ACTIONS: [
      'ASSIGN_STAFF', 'UPDATE_ANY_STATUS', 'DELETE_BOOKING', 'AUTO_SEND', 'MANAGE_GATEWAY', 'MANAGE_TEMPLATES',
      'CONFIRM_VISIT', 'MARK_SAMPLE_COLLECTED', 'MARK_PROCESSING', 'MARK_REPORT_READY', 'ADD_NOTES',
      'MANAGE_PRESCRIPTIONS', 'REVIEW_PRESCRIPTIONS', 'DELETE_PRESCRIPTION', 'MANAGE_INQUIRIES',
      'MANAGE_CATALOG', 'MANAGE_CMS', 'MANAGE_USERS', 'VIEW_AUDIT_LOGS',
      'EXPORT_DATABASE', 'IMPORT_DATABASE', 'RESTART_BACKEND'
    ] as string[]
  },
  AUDIT_ENTITIES: [
    'AUTH', 'STAFF_USER', 'BOOKING', 'PRESCRIPTION', 'INQUIRY',
    'PACKAGE', 'TEST', 'OFFER', 'CMS', 'DATABASE', 'PROFILE', 'SECURITY'
  ] as string[],
  MESSAGE_LOGS: {
    CHANNELS: [
      { code: 'ALL', label: 'All Channels' },
      { code: 'EMAIL', label: 'Email' },
      { code: 'SMS', label: 'SMS' },
      { code: 'WHATSAPP', label: 'WhatsApp' }
    ],
    STATUSES: [
      { code: 'ALL', label: 'All Statuses' },
      { code: 'SENT', label: 'Sent' },
      { code: 'FAILED', label: 'Failed' },
      { code: 'SKIPPED', label: 'Skipped' },
      { code: 'NOT_CONFIGURED', label: 'Not Configured' }
    ],
    CATEGORIES: [
      { code: 'ALL', label: 'All Categories' },
      { code: 'BOOKING_ALERT', label: 'Booking Alert' },
      { code: 'STAFF_ALERT', label: 'Staff Alert' },
      { code: 'LOGIN_OTP', label: 'Login OTP' },
      { code: 'RETRY', label: 'Retry' },
      { code: 'TEST', label: 'Test' },
      { code: 'SYSTEM', label: 'System' }
    ]
  },
  MESSAGES: {
    DB_SUMMARY_ERROR: 'Failed to load database summary.',
    DB_EXPORT_EMPTY: 'Empty backup response received.',
    DB_EXPORT_ERROR: 'Database export failed.',
    DB_BACKUP_INVALID: 'Invalid backup file.',
    DB_IMPORT_ERROR: 'Database import failed. No changes were committed.',
    DB_RESTART_ERROR: 'Could not trigger backend restart.',
    DB_RESTART_TIMEOUT: 'Backend took longer than expected to respond. Click Refresh to check status.',
    DB_RESTART_SCHEDULING: 'Scheduling backend restart...',
    DB_RESTART_WAITING: 'Restart triggered — waiting for backend to come back online...',
    DB_RESTART_PROGRESS: 'Please wait while the server reloads.',
    DB_RESTART_MODAL: {
      TITLE: 'Restart Backend Service?',
      SUBTITLE: 'Gracefully reloads the Spring Boot server without logging you out.',
      CONFIRM_LABEL: '🔄 Restart Now',
      HIGHLIGHTS: [
        'Active API requests will pause briefly (~5–15 seconds).',
        'Reloads Spring Boot context, DB connection pool & Liquibase migrations.',
        'Your admin login session stays active and reconnects automatically.'
      ],
      WARNING: 'Do not close this tab while the server is restarting — status updates live here.'
    },
    DB_SQL_MODAL: {
      TITLE: 'Execute Full SQL Restore?',
      SUBTITLE: 'Runs your SQL script inside a single PostgreSQL transaction.',
      CONFIRM_LABEL: '⬆️ Execute SQL Restore',
      HIGHLIGHTS: [
        'All DROP, CREATE, INDEX, DELETE & INSERT statements run atomically.',
        'If any statement fails, ALL changes roll back automatically.',
        'admin.db_backup_history is protected and will not be wiped.'
      ],
      WARNING: 'Make sure you have downloaded a recent backup before executing a full SQL restore.'
    },
    DB_REPLACE_MODAL: {
      TITLE: 'Replace Selected Schemas?',
      SUBTITLE: 'Existing rows in the selected schemas will be erased and replaced.',
      CONFIRM_LABEL: 'Restore & Replace',
      HIGHLIGHTS: [
        'Truncates selected tables and reloads exact rows from the backup.',
        'Runs in a single transaction — rolls back completely on any error.',
        'Upload history (admin.db_backup_history) stays preserved.'
      ],
      WARNING: 'This action replaces live data in the selected schemas.'
    },
    DB_MERGE_MODAL: {
      SUBTITLE: 'Safely inserts new rows and updates matching primary keys.',
      HIGHLIGHTS: [
        'Existing records not present in this backup will be kept untouched.',
        'Matching primary keys will be updated (ON CONFLICT DO UPDATE).',
        'Sequences are automatically reset after import.'
      ]
    },
    PROFILE_LOAD_ERROR: 'Could not load profile.',
    PROFILE_NAME_REQUIRED: 'Full name is required.',
    PROFILE_SAVED: 'Profile updated successfully.',
    PROFILE_SAVE_ERROR: 'Could not update profile.',
    THEME_SAVE_ERROR: 'Could not update theme.',
    PW_REQUIRED: 'Current and new password are required.',
    PW_MISMATCH: 'New password and confirmation do not match.',
    PW_UPDATED: 'Password changed! All other devices have been logged out.',
    PW_UPDATE_ERROR: 'Could not change password.',
    NOTIFICATIONS_EMPTY: "You're all caught up! No notifications yet.",
    USER_NAME_REQUIRED: 'Full name is required.',
    USER_EMAIL_REQUIRED: 'Email ID is compulsory.',
    USER_EMAIL_INVALID: 'Enter a valid Email ID (e.g. name@domain.com).',
    USER_PHONE_REQUIRED: 'Mobile number is compulsory.',
    USER_PHONE_INVALID: 'Enter a valid 10-digit mobile number starting with 6–9.',
    USER_PASSWORD_REQUIRED: 'Password is required for new staff users.',
    USER_SAVE_ERROR: 'Could not save user.',
    LOGIN_FIELDS_REQUIRED: 'Please enter both Email ID and password.',
    LOGIN_OTP_REQUIRED: 'Enter the 6-digit verification code.',
    LOGIN_OTP_INVALID: 'Invalid or expired OTP.',
    LOGIN_OTP_RESEND_ERROR: 'Could not send OTP via this channel.',
    LOGIN_OTP_CHANNEL_NOT_READY: 'This channel is not configured yet. Ask Super Admin to enable it in Messages.',
    LOGIN_SERVER_UNREACHABLE: 'Unable to reach server (starting up or network issue). Wait 5 seconds and tap Sign In again.',
    LOGIN_INVALID_CREDS: 'Invalid credentials or inactive account.',
    MSG_LOGS_EMPTY: 'No outgoing message logs match these filters.',
    MSG_LOGS_LOAD_ERROR: 'Could not load message dispatch logs.',
    MSG_CONFIG_SAVED: 'Saved Business Sender Config',
    EMAIL_QUOTA_NEAR_LIMIT: 'Reminder: You are nearing today’s free email limit. Reserve remaining emails for critical 2FA OTP logins.',
    EMAIL_QUOTA_REACHED: 'Daily free email limit reached! Outgoing emails (including 2FA OTPs) may be rejected until quota resets or you upgrade your Brevo plan.',
    TEMPLATE_SAVED: 'Template updated successfully.',
    TEMPLATE_SAVE_ERROR: 'Could not save template.',
    TEMPLATE_BODY_REQUIRED: 'Template body cannot be empty.',
    TEMPLATE_READ_ONLY: 'Only SUPER_ADMIN (or roles granted MANAGE_TEMPLATES) can edit templates.'
  }
} as const;
