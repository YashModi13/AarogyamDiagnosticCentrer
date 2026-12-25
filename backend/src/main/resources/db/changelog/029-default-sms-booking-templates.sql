--liquibase formatted sql

--changeset aarogyam:029-seed-booking-and-report-templates
INSERT INTO admin.message_template (template_code, channel, name, description, subject, body_template, placeholders, is_active, updated_by)
VALUES
(
  'BOOKING_ALERT_SMS',
  'SMS',
  'Booking Status Update (SMS)',
  'Default SMS template sent whenever a customer booking status is created or updated.',
  NULL,
  '{{brand}}: Booking #{{bookingId}} ({{status}}) for {{patientName}}. {{message}}',
  '{{brand}}, {{bookingId}}, {{status}}, {{patientName}}, {{title}}, {{message}}',
  TRUE,
  'SYSTEM'
),
(
  'BOOKING_ALERT_WHATSAPP',
  'WHATSAPP',
  'Booking Status Update (WhatsApp)',
  'Default WhatsApp template sent whenever a customer booking status is created or updated.',
  NULL,
  '🏥 *{{brand}}*\n\nHello *{{patientName}}*,\nBooking *#{{bookingId}}* status: *{{status}}*\n\n{{message}}',
  '{{brand}}, {{bookingId}}, {{status}}, {{patientName}}, {{title}}, {{message}}',
  TRUE,
  'SYSTEM'
),
(
  'REPORT_READY_SMS',
  'SMS',
  'Report Ready Update (SMS)',
  'Default SMS template sent when a customer lab report status becomes REPORT_READY.',
  NULL,
  '{{brand}}: Dear {{patientName}}, your lab report for Booking #{{bookingId}} is READY. {{message}}',
  '{{brand}}, {{bookingId}}, {{status}}, {{patientName}}, {{title}}, {{message}}',
  TRUE,
  'SYSTEM'
),
(
  'REPORT_READY_WHATSAPP',
  'WHATSAPP',
  'Report Ready Update (WhatsApp)',
  'Default WhatsApp template sent when a customer lab report status becomes REPORT_READY.',
  NULL,
  '✅ *{{brand}} — Report Ready*\n\nHello *{{patientName}}*,\nYour lab report for Booking *#{{bookingId}}* is now *READY*!\n\n{{message}}',
  '{{brand}}, {{bookingId}}, {{status}}, {{patientName}}, {{title}}, {{message}}',
  TRUE,
  'SYSTEM'
),
(
  'REPORT_READY_EMAIL',
  'EMAIL',
  'Report Ready Update (Email)',
  'Branded HTML email template sent when a customer lab report status becomes REPORT_READY.',
  'Your Lab Report Is Ready — Booking #{{bookingId}} | {{brand}}',
  '<div style="margin:0;padding:24px 12px;background:#F1F5F9;font-family:-apple-system,BlinkMacSystemFont,''Segoe UI'',Roboto,Arial,sans-serif;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;margin:0 auto;background:#FFFFFF;border-radius:16px;overflow:hidden;border:1px solid #E2E8F0;box-shadow:0 8px 24px rgba(15,23,42,0.06);">
    <tr>
      <td style="background:linear-gradient(135deg,#064E3B 0%,#047857 60%,#10B981 100%);padding:20px 26px;color:#FFFFFF;">
        <div style="margin-bottom:8px;">{{logoHtml}}</div>
        <div style="font-size:11px;font-weight:700;color:#D1FAE5;letter-spacing:1.1px;text-transform:uppercase;">Lab Report Ready · #{{bookingId}}</div>
      </td>
    </tr>
    <tr>
      <td style="padding:24px 26px;color:#0F172A;">
        <div style="display:inline-block;padding:4px 11px;border-radius:999px;background:#DCFCE7;color:#166534;font-size:11.5px;font-weight:700;margin-bottom:12px;">✅ REPORT READY</div>
        <h2 style="margin:0 0 10px;font-size:18px;color:#0F172A;">{{title}}</h2>
        <p style="margin:0 0 12px;font-size:14px;color:#334155;">Hello <strong>{{patientName}}</strong>,</p>
        <div style="padding:14px 16px;background:#F0FDF4;border:1px solid #BBF7D0;border-radius:10px;font-size:14px;color:#14532D;line-height:1.55;">{{message}}</div>
        <p style="margin:16px 0 0;font-size:12.5px;color:#64748B;">Please keep your Booking ID <strong>#{{bookingId}}</strong> handy when downloading or collecting your report.</p>
      </td>
    </tr>
    <tr>
      <td style="background:#F8FAFC;border-top:1px solid #E2E8F0;padding:14px 26px;font-size:11.5px;color:#64748B;text-align:center;">
        &copy; {{year}} {{brand}} · Automated report notification
      </td>
    </tr>
  </table>
</div>',
  '{{logoHtml}}, {{logoUrl}}, {{brand}}, {{title}}, {{patientName}}, {{bookingId}}, {{status}}, {{message}}, {{year}}',
  TRUE,
  'SYSTEM'
)
ON CONFLICT (template_code) DO NOTHING;
