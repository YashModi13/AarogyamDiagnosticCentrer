package com.aarogyam.web;

import com.aarogyam.model.Booking;
import com.aarogyam.model.CustomerNotification;
import com.aarogyam.model.SiteSetting;
import com.aarogyam.repo.BookingRepository;
import com.aarogyam.repo.CustomerNotificationRepository;
import com.aarogyam.repo.LookupOptionRepository;
import com.aarogyam.repo.SiteSettingRepository;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;

@Service
public class NotificationService {
    private final CustomerNotificationRepository notifications;
    private final LookupOptionRepository lookups;
    private final SiteSettingRepository settings;
    private final BookingRepository bookings;
    private final BusinessAutoSenderService autoSender;
    private final EmailNotificationService emailService;
    private final MessageDispatchLogService dispatchLog;

    public NotificationService(
            CustomerNotificationRepository notifications,
            LookupOptionRepository lookups,
            SiteSettingRepository settings,
            BookingRepository bookings,
            BusinessAutoSenderService autoSender,
            EmailNotificationService emailService,
            MessageDispatchLogService dispatchLog) {
        this.notifications = notifications;
        this.lookups = lookups;
        this.settings = settings;
        this.bookings = bookings;
        this.autoSender = autoSender;
        this.emailService = emailService;
        this.dispatchLog = dispatchLog;
    }

    public CustomerNotification notifyBookingStatus(Booking booking) {
        String status = booking.getStatus();
        var opt = lookups.findFirstByLookupGroupIgnoreCaseAndOptionCodeIgnoreCaseAndActiveTrue("BOOKING_STATUS", status);
        String label = opt.map(o -> o.getOptionLabel()).orElse(status);
        String template = opt.map(o -> o.getExtraValue())
                .filter(v -> v != null && !v.isBlank())
                .orElse("Booking #{bookingId} update for {patientName}: Status is now {status}.");

        String helpline = settings.findById("phoneDisplay").map(SiteSetting::getSettingValue).orElse("");
        String msg = template
                .replace("{bookingId}", String.valueOf(booking.getId()))
                .replace("{patientName}", nz(booking.getPatientName()))
                .replace("{items}", nz(booking.getItemsSummary()))
                .replace("{date}", booking.getPreferredDate() != null ? booking.getPreferredDate().toString() : "")
                .replace("{slot}", nz(booking.getTimeSlot()))
                .replace("{phone}", helpline)
                .replace("{status}", label);

        if (booking.getStaffNotes() != null && !booking.getStaffNotes().isBlank()) {
            msg = msg + " Note: " + booking.getStaffNotes().trim();
        }

        CustomerNotification n = new CustomerNotification();
        n.setBookingId(booking.getId());
        n.setPhone(booking.getPhone());
        n.setPatientName(booking.getPatientName());
        n.setStatus(status);
        n.setTitle("Booking #" + booking.getId() + " — " + label);
        n.setMessage(msg.length() > 595 ? msg.substring(0, 595) : msg);
        n.setRead(false);
        CustomerNotification saved = notifications.save(n);
        autoSender.autoDispatch(booking, saved);
        emailService.sendBookingStatusEmail(booking, saved);
        return saved;
    }

    /** Retries automatic sending via configured Business Mobile Number for the latest alert of a booking. */
    public Booking retryBookingAutoDispatch(Booking b) {
        List<CustomerNotification> items = notifications.findByBookingIdOrderByCreatedAtDescIdDesc(b.getId());
        CustomerNotification target = items.stream()
                .filter(n -> b.getStatus() != null && b.getStatus().equalsIgnoreCase(n.getStatus()))
                .findFirst()
                .orElse(items.isEmpty() ? null : items.get(0));
        if (target == null) {
            notifyBookingStatus(b);
        } else {
            autoSender.autoDispatch(b, target, "RETRY", "STAFF_RETRY");
            emailService.sendBookingStatusEmail(b, target);
        }
        enrichBookingsWithAlerts(List.of(b));
        return b;
    }

    /** Retries automatic sending via configured Business Mobile Number for a specific notification row. */
    public CustomerNotification retryNotificationAutoDispatch(CustomerNotification n) {
        Booking parent = n.getBookingId() != null ? bookings.findById(n.getBookingId()).orElse(null) : null;
        autoSender.autoDispatch(parent, n, "RETRY", "STAFF_RETRY");
        if (parent != null) emailService.sendBookingStatusEmail(parent, n);
        return n;
    }

    /** Populates latest in-app alert summary fields onto each booking row for Admin UI visibility. */
    public void enrichBookingsWithAlerts(List<Booking> list) {
        if (list == null || list.isEmpty()) return;
        List<Long> ids = list.stream().map(Booking::getId).toList();
        Map<Long, List<CustomerNotification>> grouped = notifications
                .findByBookingIdInOrderByCreatedAtDescIdDesc(ids)
                .stream()
                .collect(Collectors.groupingBy(CustomerNotification::getBookingId));
        for (Booking b : list) {
            List<CustomerNotification> items = grouped.getOrDefault(b.getId(), List.of());
            b.setAlertCount(items.size());
            if (!items.isEmpty()) {
                CustomerNotification latest = items.get(0);
                b.setLatestAlertStatus(latest.getStatus());
                b.setLatestAlertRead(latest.isRead());
                b.setLatestAlertMessage(latest.getMessage());
                b.setLatestAlertAt(latest.getCreatedAt());
            }
        }
    }

    /** Records WhatsApp or SMS dispatch status on both the booking and matching customer notification row. */
    public Booking recordBookingChannelDispatch(Booking b, String channel, boolean sent, String actorLabel) {
        String ch = channel != null ? channel.trim().toUpperCase() : "WHATSAPP";
        LocalDateTime now = LocalDateTime.now();
        if ("SMS".equals(ch)) {
            b.setSmsSent(sent);
            b.setSmsSentStatus(sent ? b.getStatus() : null);
            b.setSmsSentAt(sent ? now : null);
            b.setSmsSentBy(sent ? actorLabel : null);
            b.setSmsDeliveryState(sent ? "MANUAL_SENT" : "NOT_SENT");
            if (sent) b.setSmsError(null);
        } else {
            b.setWhatsappSent(sent);
            b.setWhatsappSentStatus(sent ? b.getStatus() : null);
            b.setWhatsappSentAt(sent ? now : null);
            b.setWhatsappSentBy(sent ? actorLabel : null);
            b.setWhatsappDeliveryState(sent ? "MANUAL_SENT" : "NOT_SENT");
            if (sent) b.setWhatsappError(null);
        }
        Booking saved = bookings.save(b);

        List<CustomerNotification> items = notifications.findByBookingIdOrderByCreatedAtDescIdDesc(b.getId());
        if (!items.isEmpty()) {
            CustomerNotification target = items.stream()
                    .filter(n -> b.getStatus() != null && b.getStatus().equalsIgnoreCase(n.getStatus()))
                    .findFirst()
                    .orElse(items.get(0));
            applyChannelToNotification(target, ch, sent, actorLabel, now);
            notifications.save(target);
        }
        enrichBookingsWithAlerts(List.of(saved));
        return saved;
    }

    /** Records WhatsApp or SMS dispatch status from a notification log row and syncs the parent booking if status matches. */
    public CustomerNotification recordNotificationChannelDispatch(
            CustomerNotification n, String channel, boolean sent, String actorLabel) {
        String ch = channel != null ? channel.trim().toUpperCase() : "WHATSAPP";
        LocalDateTime now = LocalDateTime.now();
        applyChannelToNotification(n, ch, sent, actorLabel, now);
        CustomerNotification saved = notifications.save(n);
        if (sent) {
            dispatchLog.record(ch, "MANUAL", "BOOKING_ALERT", n.getPhone(), n.getPatientName(),
                    n.getTitle(), n.getMessage(), "SENT", null, "Manually marked sent",
                    "BOOKING", n.getBookingId(), actorLabel);
        }

        if (n.getBookingId() != null) {
            bookings.findById(n.getBookingId()).ifPresent(b -> {
                if (b.getStatus() != null && b.getStatus().equalsIgnoreCase(n.getStatus())) {
                    if ("SMS".equals(ch)) {
                        b.setSmsSent(sent);
                        b.setSmsSentStatus(sent ? b.getStatus() : null);
                        b.setSmsSentAt(sent ? now : null);
                        b.setSmsSentBy(sent ? actorLabel : null);
                        b.setSmsDeliveryState(sent ? "MANUAL_SENT" : "NOT_SENT");
                        if (sent) b.setSmsError(null);
                    } else {
                        b.setWhatsappSent(sent);
                        b.setWhatsappSentStatus(sent ? b.getStatus() : null);
                        b.setWhatsappSentAt(sent ? now : null);
                        b.setWhatsappSentBy(sent ? actorLabel : null);
                        b.setWhatsappDeliveryState(sent ? "MANUAL_SENT" : "NOT_SENT");
                        if (sent) b.setWhatsappError(null);
                    }
                    bookings.save(b);
                }
            });
        }
        return saved;
    }

    private void applyChannelToNotification(
            CustomerNotification n, String ch, boolean sent, String actorLabel, LocalDateTime now) {
        if ("SMS".equals(ch)) {
            n.setSmsSent(sent);
            n.setSmsSentAt(sent ? now : null);
            n.setSmsSentBy(sent ? actorLabel : null);
            n.setSmsDeliveryState(sent ? "MANUAL_SENT" : "NOT_SENT");
            if (sent) n.setSmsError(null);
        } else {
            n.setWhatsappSent(sent);
            n.setWhatsappSentAt(sent ? now : null);
            n.setWhatsappSentBy(sent ? actorLabel : null);
            n.setWhatsappDeliveryState(sent ? "MANUAL_SENT" : "NOT_SENT");
            if (sent) n.setWhatsappError(null);
        }
    }

    private static String nz(String v) { return v != null ? v : ""; }
}
