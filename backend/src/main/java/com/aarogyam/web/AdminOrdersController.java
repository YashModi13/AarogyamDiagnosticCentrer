package com.aarogyam.web;

import com.aarogyam.model.Booking;
import com.aarogyam.model.CustomerNotification;
import com.aarogyam.model.Inquiry;
import com.aarogyam.model.LookupOption;
import com.aarogyam.model.PrescriptionRequest;
import com.aarogyam.repo.AdminUserRepository;
import com.aarogyam.repo.BookingRepository;
import com.aarogyam.repo.InquiryRepository;
import com.aarogyam.repo.LookupOptionRepository;
import com.aarogyam.repo.PrescriptionRequestRepository;
import jakarta.persistence.criteria.Predicate;
import jakarta.persistence.criteria.Subquery;
import jakarta.servlet.http.HttpServletRequest;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.http.*;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/admin")
public class AdminOrdersController {
    private static final Set<String> PHLEBO_STATUSES = Set.of("CONFIRMED", "SAMPLE_COLLECTED");
    private static final Set<String> TECH_STATUSES = Set.of("PROCESSING");
    private static final Set<String> PATHO_STATUSES = Set.of("REPORT_READY");
    private static final Set<String> ADMIN_ROLES = Set.of("SUPER_ADMIN", "ADMIN");

    public record StatusBody(String status, String notes) {}
    public record AssignBody(Long phlebotomistId, Long technicianId, Long pathologistId) {}
    public record ChannelMessageBody(String channel, Boolean sent) {}

    private final BookingRepository bookings;
    private final PrescriptionRequestRepository prescriptions;
    private final InquiryRepository inquiries;
    private final AdminUserRepository staffUsers;
    private final LookupOptionRepository lookups;
    private final NotificationService notificationService;
    private final StaffNotificationService staffNotifications;
    private final AuditLogService audit;
    private final AppProperties props;

    public AdminOrdersController(
            BookingRepository bookings,
            PrescriptionRequestRepository prescriptions,
            InquiryRepository inquiries,
            AdminUserRepository staffUsers,
            LookupOptionRepository lookups,
            NotificationService notificationService,
            StaffNotificationService staffNotifications,
            AuditLogService audit,
            AppProperties props) {
        this.bookings = bookings;
        this.prescriptions = prescriptions;
        this.inquiries = inquiries;
        this.staffUsers = staffUsers;
        this.lookups = lookups;
        this.notificationService = notificationService;
        this.staffNotifications = staffNotifications;
        this.audit = audit;
        this.props = props;
    }

    @GetMapping("/lookups")
    public Map<String, List<LookupOption>> adminLookups() {
        return lookups.findByActiveTrueOrderByLookupGroupAscDisplayOrderAscIdAsc()
                .stream()
                .collect(Collectors.groupingBy(LookupOption::getLookupGroup, LinkedHashMap::new, Collectors.toList()));
    }

    // ---- BOOKINGS ----
    @GetMapping("/bookings")
    public Object listBookings(
            HttpServletRequest req,
            @RequestParam(required = false) Integer limit,
            @RequestParam(required = false) Long offset,
            @RequestParam(required = false) String status,
            @RequestParam(required = false) String messageFilter,
            @RequestParam(required = false) String q) {
        var actor = (AdminSessionService.AdminSession) req.getAttribute("adminSession");
        String role = actor != null ? actor.role().toUpperCase() : "ADMIN";

        if (limit == null && offset == null) {
            var all = bookings.findAll(Sort.by(Sort.Direction.DESC, "createdAt"));
            List<Booking> result = all.stream().filter(b -> canAccessBooking(b, actor)).toList();
            notificationService.enrichBookingsWithAlerts(result);
            return result;
        }

        Specification<Booking> spec = (root, query, cb) -> {
            List<Predicate> preds = new ArrayList<>();
            switch (role) {
                case "PHLEBOTOMIST" -> {
                    Predicate unassigned = cb.and(
                            cb.isNull(root.get("assignedPhlebotomistId")),
                            cb.upper(root.get("status")).in("PENDING", "CONFIRMED", "SAMPLE_COLLECTED"));
                    preds.add(actor != null
                            ? cb.or(cb.equal(root.get("assignedPhlebotomistId"), actor.userId()), unassigned)
                            : unassigned);
                }
                case "LAB_TECHNICIAN" -> {
                    Predicate unassigned = cb.and(
                            cb.isNull(root.get("assignedTechnicianId")),
                            cb.upper(root.get("status")).in("SAMPLE_COLLECTED", "PROCESSING"));
                    preds.add(actor != null
                            ? cb.or(cb.equal(root.get("assignedTechnicianId"), actor.userId()), unassigned)
                            : unassigned);
                }
                case "PATHOLOGIST" -> {
                    Predicate unassigned = cb.and(
                            cb.isNull(root.get("assignedPathologistId")),
                            cb.upper(root.get("status")).in("SAMPLE_COLLECTED", "PROCESSING", "REPORT_READY"));
                    preds.add(actor != null
                            ? cb.or(cb.equal(root.get("assignedPathologistId"), actor.userId()), unassigned)
                            : unassigned);
                }
                default -> {}
            }
            if (status != null && !status.isBlank() && !"ALL".equalsIgnoreCase(status)) {
                preds.add(cb.equal(cb.upper(root.get("status")), status.trim().toUpperCase()));
            }
            if (q != null && !q.isBlank()) {
                String like = "%" + q.trim().toLowerCase() + "%";
                List<Predicate> ors = new ArrayList<>(List.of(
                        cb.like(cb.lower(cb.coalesce(root.get("patientName"), "")), like),
                        cb.like(cb.lower(cb.coalesce(root.get("phone"), "")), like),
                        cb.like(cb.lower(cb.coalesce(root.get("pincode"), "")), like)
                ));
                try {
                    ors.add(cb.equal(root.get("id"), Long.parseLong(q.trim())));
                } catch (NumberFormatException ignored) {}
                preds.add(cb.or(ors.toArray(new Predicate[0])));
            }
            String mf = messageFilter != null ? messageFilter.trim().toUpperCase() : "ALL";
            switch (mf) {
                case "WA_SENT" -> preds.add(cb.and(
                        cb.isTrue(root.get("whatsappSent")),
                        cb.equal(cb.upper(cb.coalesce(root.get("whatsappSentStatus"), "")), cb.upper(cb.coalesce(root.get("status"), "")))));
                case "WA_NOT_SENT" -> preds.add(cb.or(
                        cb.isFalse(root.get("whatsappSent")),
                        cb.notEqual(cb.upper(cb.coalesce(root.get("whatsappSentStatus"), "")), cb.upper(cb.coalesce(root.get("status"), "")))));
                case "SMS_SENT" -> preds.add(cb.and(
                        cb.isTrue(root.get("smsSent")),
                        cb.equal(cb.upper(cb.coalesce(root.get("smsSentStatus"), "")), cb.upper(cb.coalesce(root.get("status"), "")))));
                case "SMS_NOT_SENT" -> preds.add(cb.or(
                        cb.isFalse(root.get("smsSent")),
                        cb.notEqual(cb.upper(cb.coalesce(root.get("smsSentStatus"), "")), cb.upper(cb.coalesce(root.get("status"), "")))));
                case "UNREAD_ALERT" -> {
                    Subquery<Long> sq = query.subquery(Long.class);
                    var nRoot = sq.from(CustomerNotification.class);
                    sq.select(nRoot.get("id")).where(
                            cb.equal(nRoot.get("bookingId"), root.get("id")),
                            cb.isFalse(nRoot.get("read")));
                    preds.add(cb.exists(sq));
                }
                case "READ_ALERT" -> {
                    Subquery<Long> sq = query.subquery(Long.class);
                    var nRoot = sq.from(CustomerNotification.class);
                    sq.select(nRoot.get("id")).where(
                            cb.equal(nRoot.get("bookingId"), root.get("id")),
                            cb.isTrue(nRoot.get("read")));
                    preds.add(cb.exists(sq));
                }
                default -> {}
            }
            return cb.and(preds.toArray(new Predicate[0]));
        };
        var pageReq = OffsetLimitPageable.of(limit, offset, props, Sort.by(Sort.Direction.DESC, "createdAt").and(Sort.by(Sort.Direction.DESC, "id")));
        Page<Booking> page = bookings.findAll(spec, pageReq);
        notificationService.enrichBookingsWithAlerts(page.getContent());
        return PagedResult.from(page, pageReq.getPageSize(), pageReq.getOffset());
    }

    @PatchMapping("/bookings/{id}/assign")
    public ResponseEntity<?> assignBooking(@PathVariable Long id, @RequestBody AssignBody body, HttpServletRequest req) {
        var actor = (AdminSessionService.AdminSession) req.getAttribute("adminSession");
        String role = actor != null ? actor.role().toUpperCase() : "";
        if (!ADMIN_ROLES.contains(role)) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).body(Map.of("message", "Only Admin or Super Admin can assign staff."));
        }
        var opt = bookings.findById(id);
        if (opt.isEmpty()) return ResponseEntity.notFound().build();

        Booking b = opt.get();
        if (body.phlebotomistId() != null) {
            if (body.phlebotomistId() == 0) {
                b.setAssignedPhlebotomistId(null);
                b.setAssignedPhlebotomistName(null);
            } else {
                staffUsers.findById(body.phlebotomistId()).ifPresent(u -> {
                    b.setAssignedPhlebotomistId(u.getId());
                    b.setAssignedPhlebotomistName(u.getFullName());
                });
            }
        }
        if (body.technicianId() != null) {
            if (body.technicianId() == 0) {
                b.setAssignedTechnicianId(null);
                b.setAssignedTechnicianName(null);
            } else {
                staffUsers.findById(body.technicianId()).ifPresent(u -> {
                    b.setAssignedTechnicianId(u.getId());
                    b.setAssignedTechnicianName(u.getFullName());
                });
            }
        }
        if (body.pathologistId() != null) {
            if (body.pathologistId() == 0) {
                b.setAssignedPathologistId(null);
                b.setAssignedPathologistName(null);
            } else {
                staffUsers.findById(body.pathologistId()).ifPresent(u -> {
                    b.setAssignedPathologistId(u.getId());
                    b.setAssignedPathologistName(u.getFullName());
                });
            }
        }
        b.setUpdatedBy(actor != null ? actor.fullName() + " (" + role + ")" : null);
        b.setUpdatedAt(LocalDateTime.now());
        Booking saved = bookings.save(b);

        audit.log(req, "ASSIGN_BOOKING", "BOOKING", saved.getId(),
                "Assigned -> Phlebo: " + nz(saved.getAssignedPhlebotomistName())
                        + ", Tech: " + nz(saved.getAssignedTechnicianName())
                        + ", Pathologist: " + nz(saved.getAssignedPathologistName()));
        if (body.phlebotomistId() != null && body.phlebotomistId() > 0) {
            staffNotifications.notifyUser(body.phlebotomistId(), "ASSIGNMENT", "INFO",
                    "Booking #" + saved.getId() + " assigned to you",
                    "Sample collection for " + saved.getPatientName() + " on " + saved.getPreferredDate() + ".",
                    "BOOKING", saved.getId());
        }
        if (body.technicianId() != null && body.technicianId() > 0) {
            staffNotifications.notifyUser(body.technicianId(), "ASSIGNMENT", "INFO",
                    "Booking #" + saved.getId() + " assigned to you",
                    "Lab processing for " + saved.getPatientName() + " (" + saved.getStatus() + ").",
                    "BOOKING", saved.getId());
        }
        if (body.pathologistId() != null && body.pathologistId() > 0) {
            staffNotifications.notifyUser(body.pathologistId(), "ASSIGNMENT", "INFO",
                    "Booking #" + saved.getId() + " assigned to you",
                    "Report review & sign-off for " + saved.getPatientName() + ".",
                    "BOOKING", saved.getId());
        }
        return ResponseEntity.ok(saved);
    }

    @PatchMapping("/bookings/{id}/status")
    public ResponseEntity<?> updateBookingStatus(@PathVariable Long id, @RequestBody StatusBody body, HttpServletRequest req) {
        var actor = (AdminSessionService.AdminSession) req.getAttribute("adminSession");
        String role = actor != null ? actor.role().toUpperCase() : "";

        var opt = bookings.findById(id);
        if (opt.isEmpty()) return ResponseEntity.notFound().build();
        Booking b = opt.get();

        if (!canAccessBooking(b, actor)) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN)
                    .body(Map.of("message", "This booking belongs to another staff queue or workflow stage."));
        }

        String newStatus = body.status() != null && !body.status().isBlank()
                ? body.status().trim().toUpperCase()
                : b.getStatus();

        boolean statusChanged = !newStatus.equals(b.getStatus());
        if (statusChanged) {
            boolean allowed = switch (role) {
                case "SUPER_ADMIN", "ADMIN" -> true;
                case "PHLEBOTOMIST" -> PHLEBO_STATUSES.contains(newStatus);
                case "LAB_TECHNICIAN" -> TECH_STATUSES.contains(newStatus);
                case "PATHOLOGIST" -> PATHO_STATUSES.contains(newStatus);
                default -> false;
            };
            if (!allowed) {
                return ResponseEntity.status(HttpStatus.FORBIDDEN)
                        .body(Map.of("message", role + " is not permitted to set booking status to " + newStatus));
            }
            if ("PHLEBOTOMIST".equals(role) && b.getAssignedPhlebotomistId() == null && actor != null) {
                b.setAssignedPhlebotomistId(actor.userId());
                b.setAssignedPhlebotomistName(actor.fullName());
            } else if ("LAB_TECHNICIAN".equals(role) && b.getAssignedTechnicianId() == null && actor != null) {
                b.setAssignedTechnicianId(actor.userId());
                b.setAssignedTechnicianName(actor.fullName());
            } else if ("PATHOLOGIST".equals(role) && b.getAssignedPathologistId() == null && actor != null) {
                b.setAssignedPathologistId(actor.userId());
                b.setAssignedPathologistName(actor.fullName());
            }
        }

        String oldStatus = b.getStatus();
        b.setStatus(newStatus);
        if (body.notes() != null) b.setStaffNotes(body.notes().trim());
        b.setUpdatedBy(actor != null ? actor.fullName() + " (" + role + ")" : null);
        b.setUpdatedAt(LocalDateTime.now());
        Booking saved = bookings.save(b);

        if (statusChanged) {
            notificationService.notifyBookingStatus(saved);
        }

        audit.log(req, "UPDATE_BOOKING_STATUS", "BOOKING", saved.getId(),
                "Booking #" + saved.getId() + " (" + saved.getPatientName() + "): " + oldStatus + " -> " + saved.getStatus()
                        + (body.notes() != null && !body.notes().isBlank() ? " | Notes: " + body.notes().trim() : ""));
        notificationService.enrichBookingsWithAlerts(List.of(saved));
        return ResponseEntity.ok(saved);
    }

    @PostMapping("/bookings/{id}/message-sent")
    public ResponseEntity<?> markMessageSent(
            @PathVariable Long id,
            @RequestBody ChannelMessageBody body,
            HttpServletRequest req) {
        var opt = bookings.findById(id);
        if (opt.isEmpty()) return ResponseEntity.notFound().build();

        var actor = (AdminSessionService.AdminSession) req.getAttribute("adminSession");
        if (!canAccessBooking(opt.get(), actor)) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN)
                    .body(Map.of("message", "You can only notify bookings in your assigned queue."));
        }
        String actorLabel = actor != null ? actor.fullName() + " (" + actor.role().toUpperCase() + ")" : "Staff";
        String channel = body.channel() != null ? body.channel().trim().toUpperCase() : "WHATSAPP";
        boolean sent = body.sent() == null || body.sent();

        Booking saved = notificationService.recordBookingChannelDispatch(opt.get(), channel, sent, actorLabel);
        audit.log(req, "CUSTOMER_MESSAGE_" + channel, "BOOKING", saved.getId(),
                channel + " marked " + (sent ? "SENT" : "NOT_SENT")
                        + " for Booking #" + saved.getId() + " (" + saved.getPhone() + ", status " + saved.getStatus() + ")");
        return ResponseEntity.ok(saved);
    }

    @PostMapping("/bookings/{id}/auto-retry")
    public ResponseEntity<?> retryAutoSend(@PathVariable Long id, HttpServletRequest req) {
        var opt = bookings.findById(id);
        if (opt.isEmpty()) return ResponseEntity.notFound().build();
        var actor = (AdminSessionService.AdminSession) req.getAttribute("adminSession");
        if (!canAccessBooking(opt.get(), actor)) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN)
                    .body(Map.of("message", "You can only trigger alerts for bookings in your assigned queue."));
        }
        Booking saved = notificationService.retryBookingAutoDispatch(opt.get());
        audit.log(req, "AUTO_RETRY_MESSAGE", "BOOKING", saved.getId(),
                "Auto-send triggered from Business Number -> WA: " + saved.getWhatsappDeliveryState()
                        + ", SMS: " + saved.getSmsDeliveryState());
        return ResponseEntity.ok(saved);
    }

    @DeleteMapping("/bookings/{id}")
    public ResponseEntity<?> deleteBooking(@PathVariable Long id, HttpServletRequest req) {
        var actor = (AdminSessionService.AdminSession) req.getAttribute("adminSession");
        if (actor == null || !ADMIN_ROLES.contains(actor.role().toUpperCase())) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).body(Map.of("message", "Only Admin or Super Admin can delete bookings."));
        }
        if (!bookings.existsById(id)) return ResponseEntity.notFound().build();
        bookings.deleteById(id);
        audit.log(req, "DELETE_BOOKING", "BOOKING", id, "Deleted booking #" + id);
        return ResponseEntity.noContent().build();
    }

    // ---- PRESCRIPTION REQUESTS ----
    @GetMapping("/prescriptions")
    public Object listPrescriptions(
            @RequestParam(required = false) Integer limit,
            @RequestParam(required = false) Long offset) {
        var sort = Sort.by(Sort.Direction.DESC, "createdAt").and(Sort.by(Sort.Direction.DESC, "id"));
        if (limit == null && offset == null) {
            return prescriptions.findAll(sort);
        }
        var pageReq = OffsetLimitPageable.of(limit, offset, props, sort);
        return PagedResult.from(prescriptions.findAll(pageReq), pageReq.getPageSize(), pageReq.getOffset());
    }

    @GetMapping("/prescriptions/{id}/file")
    public ResponseEntity<byte[]> downloadPrescription(@PathVariable Long id) {
        var opt = prescriptions.findById(id);
        if (opt.isEmpty() || opt.get().getFileData() == null) {
            return ResponseEntity.notFound().build();
        }
        PrescriptionRequest rx = opt.get();
        MediaType mt = MediaType.APPLICATION_OCTET_STREAM;
        try {
            if (rx.getContentType() != null) mt = MediaType.parseMediaType(rx.getContentType());
        } catch (Exception ignored) {}
        String safeName = PrescriptionController.sanitizeFileName(rx.getFileName());
        boolean isImage = rx.getContentType() != null && rx.getContentType().startsWith("image/");
        String disposition = isImage ? "inline" : "attachment";
        return ResponseEntity.ok()
                .contentType(mt)
                .header("X-Content-Type-Options", "nosniff")
                .header(HttpHeaders.CONTENT_DISPOSITION, disposition + "; filename=\"" + safeName + "\"")
                .body(rx.getFileData());
    }

    @PatchMapping("/prescriptions/{id}/status")
    public ResponseEntity<?> updatePrescriptionStatus(@PathVariable Long id, @RequestBody StatusBody body, HttpServletRequest req) {
        var actor = (AdminSessionService.AdminSession) req.getAttribute("adminSession");
        String role = actor != null ? actor.role().toUpperCase() : "";
        if (!ADMIN_ROLES.contains(role) && !"PATHOLOGIST".equals(role)) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN)
                    .body(Map.of("message", "Only Admin, Super Admin, or Pathologist can update prescription status."));
        }
        return prescriptions.findById(id).map(rx -> {
            if (body.status() != null && !body.status().isBlank()) rx.setStatus(body.status().trim().toUpperCase());
            if (body.notes() != null) rx.setNotes(body.notes());
            PrescriptionRequest saved = prescriptions.save(rx);
            audit.log(req, "UPDATE_PRESCRIPTION", "PRESCRIPTION", saved.getId(),
                    "Prescription #RX-" + saved.getId() + " set to " + saved.getStatus());
            return ResponseEntity.ok(saved);
        }).orElseGet(() -> ResponseEntity.notFound().build());
    }

    @DeleteMapping("/prescriptions/{id}")
    public ResponseEntity<?> deletePrescription(@PathVariable Long id, HttpServletRequest req) {
        var actor = (AdminSessionService.AdminSession) req.getAttribute("adminSession");
        if (actor == null || !ADMIN_ROLES.contains(actor.role().toUpperCase())) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).body(Map.of("message", "Only Admin or Super Admin can delete prescriptions."));
        }
        if (!prescriptions.existsById(id)) return ResponseEntity.notFound().build();
        prescriptions.deleteById(id);
        audit.log(req, "DELETE_PRESCRIPTION", "PRESCRIPTION", id, "Deleted prescription #RX-" + id);
        return ResponseEntity.noContent().build();
    }

    // ---- INQUIRIES ----
    @GetMapping("/inquiries")
    public Object listInquiries(
            @RequestParam(required = false) Integer limit,
            @RequestParam(required = false) Long offset) {
        var sort = Sort.by(Sort.Direction.DESC, "createdAt").and(Sort.by(Sort.Direction.DESC, "id"));
        if (limit == null && offset == null) {
            return inquiries.findAll(sort);
        }
        var pageReq = OffsetLimitPageable.of(limit, offset, props, sort);
        return PagedResult.from(inquiries.findAll(pageReq), pageReq.getPageSize(), pageReq.getOffset());
    }

    @PatchMapping("/inquiries/{id}/status")
    public ResponseEntity<Inquiry> updateInquiryStatus(@PathVariable Long id, @RequestBody StatusBody body, HttpServletRequest req) {
        return inquiries.findById(id).map(i -> {
            if (body.status() != null && !body.status().isBlank()) i.setStatus(body.status().trim().toUpperCase());
            Inquiry saved = inquiries.save(i);
            audit.log(req, "UPDATE_INQUIRY", "INQUIRY", saved.getId(),
                    "Inquiry #INQ-" + saved.getId() + " (" + saved.getName() + ") set to " + saved.getStatus());
            return ResponseEntity.ok(saved);
        }).orElseGet(() -> ResponseEntity.notFound().build());
    }

    @DeleteMapping("/inquiries/{id}")
    public ResponseEntity<?> deleteInquiry(@PathVariable Long id, HttpServletRequest req) {
        var actor = (AdminSessionService.AdminSession) req.getAttribute("adminSession");
        if (actor == null || !ADMIN_ROLES.contains(actor.role().toUpperCase())) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).body(Map.of("message", "Only Admin or Super Admin can delete inquiries."));
        }
        if (!inquiries.existsById(id)) return ResponseEntity.notFound().build();
        inquiries.deleteById(id);
        audit.log(req, "DELETE_INQUIRY", "INQUIRY", id, "Deleted inquiry #INQ-" + id);
        return ResponseEntity.ok(Map.of("deleted", true));
    }

    private static String nz(String s) { return s != null ? s : "Unassigned"; }

    private static boolean canAccessBooking(Booking b, AdminSessionService.AdminSession actor) {
        if (actor == null) return false;
        String role = actor.role().toUpperCase();
        String st = b.getStatus() != null ? b.getStatus().toUpperCase() : "";
        return switch (role) {
            case "SUPER_ADMIN", "ADMIN" -> true;
            case "PHLEBOTOMIST" -> b.getAssignedPhlebotomistId() != null
                    ? b.getAssignedPhlebotomistId().equals(actor.userId())
                    : Set.of("PENDING", "CONFIRMED", "SAMPLE_COLLECTED").contains(st);
            case "LAB_TECHNICIAN" -> b.getAssignedTechnicianId() != null
                    ? b.getAssignedTechnicianId().equals(actor.userId())
                    : Set.of("SAMPLE_COLLECTED", "PROCESSING").contains(st);
            case "PATHOLOGIST" -> b.getAssignedPathologistId() != null
                    ? b.getAssignedPathologistId().equals(actor.userId())
                    : Set.of("SAMPLE_COLLECTED", "PROCESSING", "REPORT_READY").contains(st);
            default -> false;
        };
    }
}
