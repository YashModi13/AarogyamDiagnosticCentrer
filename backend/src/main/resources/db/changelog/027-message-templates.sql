--liquibase formatted sql

--changeset aarogyam:027-create-message-template-table
CREATE TABLE IF NOT EXISTS admin.message_template (
  id BIGSERIAL PRIMARY KEY,
  template_code VARCHAR(60) NOT NULL UNIQUE,
  channel VARCHAR(20) NOT NULL,
  name VARCHAR(120) NOT NULL,
  description VARCHAR(255),
  subject VARCHAR(255),
  body_template TEXT NOT NULL,
  placeholders VARCHAR(300),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  updated_by VARCHAR(120),
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_mt_channel_active ON admin.message_template (channel, is_active);

--changeset aarogyam:027-seed-default-message-templates
INSERT INTO admin.message_template (template_code, channel, name, description, subject, body_template, placeholders, is_active, updated_by)
VALUES
(
  'LOGIN_OTP_EMAIL',
  'EMAIL',
  'Login 2FA Verification OTP (Email)',
  'Sent after staff email/password login when Two-Factor Authentication is enabled.',
  '{{brand}} — Your Login Verification Code',
  '<div style="margin:0;padding:24px 12px;background:#F1F5F9;font-family:-apple-system,BlinkMacSystemFont,''Segoe UI'',Roboto,Arial,sans-serif;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:520px;margin:0 auto;background:#FFFFFF;border-radius:16px;overflow:hidden;border:1px solid #E2E8F0;box-shadow:0 8px 24px rgba(15,23,42,0.06);">
    <tr>
      <td style="background:linear-gradient(135deg,#1E1B4B 0%,#2B248C 60%,#4E47B5 100%);padding:22px 26px;color:#FFFFFF;">
        <div style="font-size:18px;font-weight:800;letter-spacing:0.3px;">{{brand}}</div>
        <div style="font-size:11px;font-weight:600;color:#C7D2FE;letter-spacing:1.2px;text-transform:uppercase;margin-top:3px;">Staff Portal Security Verification</div>
      </td>
    </tr>
    <tr>
      <td style="padding:26px;color:#0F172A;">
        <p style="margin:0 0 10px;font-size:15px;">Hello <strong>{{fullName}}</strong>,</p>
        <p style="margin:0 0 18px;font-size:14px;color:#475569;line-height:1.55;">Use the verification code below to complete your sign-in to the staff portal:</p>
        <div style="text-align:center;margin:20px 0;padding:18px 14px;background:#EEF2FF;border:1.5px dashed #4E47B5;border-radius:12px;">
          <div style="font-size:32px;font-weight:800;letter-spacing:10px;color:#2B248C;font-family:''Courier New'',Courier,monospace;">{{otp}}</div>
          <div style="margin-top:8px;font-size:12px;color:#4338CA;font-weight:600;">Valid for {{expireMinutes}} minutes</div>
        </div>
        <p style="margin:18px 0 0;font-size:12.5px;color:#64748B;line-height:1.5;">For your security, never share this code with anyone. If you did not try to sign in, please change your password right away.</p>
      </td>
    </tr>
    <tr>
      <td style="background:#F8FAFC;border-top:1px solid #E2E8F0;padding:14px 26px;font-size:11.5px;color:#64748B;text-align:center;">
        &copy; {{year}} {{brand}} · Automated security message
      </td>
    </tr>
  </table>
</div>',
  '{{brand}}, {{fullName}}, {{otp}}, {{expireMinutes}}, {{year}}',
  TRUE,
  'SYSTEM'
),
(
  'LOGIN_OTP_SMS',
  'SMS',
  'Login 2FA Verification OTP (SMS)',
  'Sent when staff requests 2FA OTP delivery over SMS.',
  NULL,
  'Your {{brand}} login OTP is {{otp}}. Valid for {{expireMinutes}} minutes. Do not share this code with anyone.',
  '{{brand}}, {{fullName}}, {{otp}}, {{expireMinutes}}',
  TRUE,
  'SYSTEM'
),
(
  'LOGIN_OTP_WHATSAPP',
  'WHATSAPP',
  'Login 2FA Verification OTP (WhatsApp)',
  'Sent when staff requests 2FA OTP delivery over WhatsApp.',
  NULL,
  '🔐 *{{brand}} — Login Verification*\n\nHello {{fullName}},\nYour one-time verification code is: *{{otp}}*\n\n⏱ Valid for *{{expireMinutes}} minutes*.\nDo not share this code with anyone.',
  '{{brand}}, {{fullName}}, {{otp}}, {{expireMinutes}}',
  TRUE,
  'SYSTEM'
),
(
  'BOOKING_ALERT_EMAIL',
  'EMAIL',
  'Booking Status Update (Email)',
  'Sent to patients when their booking is created or status changes.',
  '{{title}} — {{brand}}',
  '<div style="margin:0;padding:24px 12px;background:#F1F5F9;font-family:-apple-system,BlinkMacSystemFont,''Segoe UI'',Roboto,Arial,sans-serif;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;margin:0 auto;background:#FFFFFF;border-radius:16px;overflow:hidden;border:1px solid #E2E8F0;box-shadow:0 8px 24px rgba(15,23,42,0.06);">
    <tr>
      <td style="background:linear-gradient(135deg,#1E1B4B 0%,#2B248C 60%,#4E47B5 100%);padding:20px 26px;color:#FFFFFF;">
        <div style="font-size:17px;font-weight:800;">{{brand}}</div>
        <div style="font-size:11px;font-weight:600;color:#C7D2FE;letter-spacing:1px;text-transform:uppercase;margin-top:2px;">Booking Update · #{{bookingId}}</div>
      </td>
    </tr>
    <tr>
      <td style="padding:24px 26px;color:#0F172A;">
        <div style="display:inline-block;padding:4px 10px;border-radius:999px;background:#EEF2FF;color:#2B248C;font-size:11.5px;font-weight:700;margin-bottom:12px;">{{status}}</div>
        <h2 style="margin:0 0 10px;font-size:17px;color:#0F172A;">{{title}}</h2>
        <p style="margin:0 0 12px;font-size:14px;color:#334155;">Hello <strong>{{patientName}}</strong>,</p>
        <div style="padding:14px 16px;background:#F8FAFC;border:1px solid #E2E8F0;border-radius:10px;font-size:14px;color:#1E293B;line-height:1.55;">{{message}}</div>
      </td>
    </tr>
    <tr>
      <td style="background:#F8FAFC;border-top:1px solid #E2E8F0;padding:14px 26px;font-size:11.5px;color:#64748B;text-align:center;">
        &copy; {{year}} {{brand}} · Automated booking notification
      </td>
    </tr>
  </table>
</div>',
  '{{brand}}, {{title}}, {{patientName}}, {{bookingId}}, {{status}}, {{message}}, {{year}}',
  TRUE,
  'SYSTEM'
),
(
  'STAFF_ALERT_EMAIL',
  'EMAIL',
  'Staff Notification Alert (Email)',
  'Sent to staff members for security, assignment, booking, and prescription alerts.',
  '[{{category}}] {{title}}',
  '<div style="margin:0;padding:24px 12px;background:#F1F5F9;font-family:-apple-system,BlinkMacSystemFont,''Segoe UI'',Roboto,Arial,sans-serif;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;margin:0 auto;background:#FFFFFF;border-radius:16px;overflow:hidden;border:1px solid #E2E8F0;">
    <tr>
      <td style="background:linear-gradient(135deg,#0F172A 0%,#2B248C 100%);padding:18px 24px;color:#FFFFFF;">
        <div style="font-size:16px;font-weight:800;">{{brand}}</div>
        <div style="font-size:11px;font-weight:600;color:#CBD5E1;letter-spacing:1px;text-transform:uppercase;margin-top:2px;">Staff Alert · {{category}}</div>
      </td>
    </tr>
    <tr>
      <td style="padding:22px 24px;color:#0F172A;">
        <p style="margin:0 0 8px;font-size:14px;color:#475569;">Hello <strong>{{fullName}}</strong>,</p>
        <h3 style="margin:0 0 10px;font-size:16px;color:#0F172A;">{{title}}</h3>
        <div style="padding:13px 15px;background:#F8FAFC;border-left:3px solid #4E47B5;border-radius:6px;font-size:13.5px;color:#334155;line-height:1.55;">{{message}}</div>
      </td>
    </tr>
    <tr>
      <td style="background:#F8FAFC;border-top:1px solid #E2E8F0;padding:12px 24px;font-size:11.5px;color:#64748B;text-align:center;">
        &copy; {{year}} {{brand}} · Staff &amp; Operations Console
      </td>
    </tr>
  </table>
</div>',
  '{{brand}}, {{fullName}}, {{category}}, {{title}}, {{message}}, {{year}}',
  TRUE,
  'SYSTEM'
),
(
  'TEST_MESSAGE_EMAIL',
  'EMAIL',
  'Gateway Test Notification (Email)',
  'Sent when an admin clicks Test inside Gateway Setup.',
  '{{brand}} — Test Email Notification',
  '<div style="margin:0;padding:24px 12px;background:#F1F5F9;font-family:-apple-system,BlinkMacSystemFont,''Segoe UI'',Roboto,Arial,sans-serif;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:540px;margin:0 auto;background:#FFFFFF;border-radius:16px;overflow:hidden;border:1px solid #E2E8F0;">
    <tr>
      <td style="background:#2B248C;padding:18px 24px;color:#FFFFFF;font-size:16px;font-weight:800;">{{brand}}</td>
    </tr>
    <tr>
      <td style="padding:22px 24px;color:#0F172A;">
        <h3 style="margin:0 0 8px;font-size:16px;">{{title}}</h3>
        <p style="margin:0;font-size:14px;color:#334155;line-height:1.55;">{{message}}</p>
      </td>
    </tr>
    <tr>
      <td style="background:#F8FAFC;border-top:1px solid #E2E8F0;padding:12px 24px;font-size:11.5px;color:#64748B;text-align:center;">
        &copy; {{year}} {{brand}} · Test dispatch verified
      </td>
    </tr>
  </table>
</div>',
  '{{brand}}, {{title}}, {{message}}, {{year}}',
  TRUE,
  'SYSTEM'
)
ON CONFLICT (template_code) DO NOTHING;

--changeset aarogyam:027-grant-manage-templates-permission
UPDATE admin.role_permission
SET allowed_actions = allowed_actions || ',MANAGE_TEMPLATES'
WHERE role_code = 'SUPER_ADMIN'
  AND COALESCE(allowed_actions, '') NOT LIKE '%MANAGE_TEMPLATES%';
