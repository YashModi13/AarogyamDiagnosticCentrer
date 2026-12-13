package com.aarogyam.web;

import com.aarogyam.model.Booking;
import com.aarogyam.repo.*;
import jakarta.servlet.http.HttpServletRequest;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.YearMonth;
import java.time.format.DateTimeFormatter;
import java.util.*;
import org.springframework.data.domain.Sort;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/admin")
public class AdminDashboardController {
    private static final DateTimeFormatter DAY_FMT = DateTimeFormatter.ofPattern("dd MMM");
    private static final DateTimeFormatter MONTH_FMT = DateTimeFormatter.ofPattern("MMM yy");

    private final BookingRepository bookings;
    private final PrescriptionRequestRepository prescriptions;
    private final InquiryRepository inquiries;
    private final HealthPackageRepository packages;
    private final LabTestRepository tests;
    private final PromoOfferRepository offers;
    private final HomeSectionRepository homeSections;
    private final AdminUserRepository staffUsers;

    public AdminDashboardController(
            BookingRepository bookings,
            PrescriptionRequestRepository prescriptions,
            InquiryRepository inquiries,
            HealthPackageRepository packages,
            LabTestRepository tests,
            PromoOfferRepository offers,
            HomeSectionRepository homeSections,
            AdminUserRepository staffUsers) {
        this.bookings = bookings;
        this.prescriptions = prescriptions;
        this.inquiries = inquiries;
        this.packages = packages;
        this.tests = tests;
        this.offers = offers;
        this.homeSections = homeSections;
        this.staffUsers = staffUsers;
    }

    @GetMapping("/overview")
    public Map<String, Object> overview(
            @RequestParam(defaultValue = "ALL") String period,
            @RequestParam(defaultValue = "ALL") String visitType,
            HttpServletRequest req) {
        var actor = (AdminSessionService.AdminSession) req.getAttribute("adminSession");
        String role = actor != null ? actor.role().toUpperCase() : "ADMIN";
        String normPeriod = period.trim().toUpperCase();
        String normVisit = visitType.trim().toUpperCase();

        var allBookings = bookings.findAll(Sort.by(Sort.Direction.DESC, "createdAt"));
        var roleBookings = switch (role) {
            case "PHLEBOTOMIST" -> allBookings.stream().filter(b ->
                    b.getAssignedPhlebotomistId() != null
                            ? (actor != null && b.getAssignedPhlebotomistId().equals(actor.userId()))
                            : ("PENDING".equalsIgnoreCase(b.getStatus())
                                    || "CONFIRMED".equalsIgnoreCase(b.getStatus())
                                    || "SAMPLE_COLLECTED".equalsIgnoreCase(b.getStatus()))).toList();
            case "LAB_TECHNICIAN" -> allBookings.stream().filter(b ->
                    b.getAssignedTechnicianId() != null
                            ? (actor != null && b.getAssignedTechnicianId().equals(actor.userId()))
                            : ("SAMPLE_COLLECTED".equalsIgnoreCase(b.getStatus())
                                    || "PROCESSING".equalsIgnoreCase(b.getStatus()))).toList();
            case "PATHOLOGIST" -> allBookings.stream().filter(b ->
                    b.getAssignedPathologistId() != null
                            ? (actor != null && b.getAssignedPathologistId().equals(actor.userId()))
                            : ("PROCESSING".equalsIgnoreCase(b.getStatus())
                                    || "SAMPLE_COLLECTED".equalsIgnoreCase(b.getStatus())
                                    || "REPORT_READY".equalsIgnoreCase(b.getStatus()))).toList();
            default -> allBookings;
        };

        // Filter by visit mode (ALL / HOME / CENTRE)
        var visitFiltered = roleBookings.stream().filter(b -> switch (normVisit) {
            case "HOME" -> b.isHomeCollection();
            case "CENTRE" -> !b.isHomeCollection();
            default -> true;
        }).toList();

        LocalDate today = LocalDate.now();
        var filteredBookings = visitFiltered.stream()
                .filter(b -> matchesPeriod(b, normPeriod, today))
                .toList();

        long pendingBookings = filteredBookings.stream().filter(b -> "PENDING".equalsIgnoreCase(b.getStatus())).count();
        long confirmedBookings = filteredBookings.stream().filter(b -> "CONFIRMED".equalsIgnoreCase(b.getStatus())).count();
        long collectedBookings = filteredBookings.stream().filter(b -> "SAMPLE_COLLECTED".equalsIgnoreCase(b.getStatus())).count();
        long processingBookings = filteredBookings.stream().filter(b -> "PROCESSING".equalsIgnoreCase(b.getStatus())).count();
        long reportReadyBookings = filteredBookings.stream().filter(b -> "REPORT_READY".equalsIgnoreCase(b.getStatus())).count();
        long cancelledBookings = filteredBookings.stream().filter(b -> "CANCELLED".equalsIgnoreCase(b.getStatus())).count();
        long homeVisits = filteredBookings.stream().filter(Booking::isHomeCollection).count();
        long centreVisits = filteredBookings.size() - homeVisits;

        BigDecimal collectionRevenue = filteredBookings.stream()
                .filter(b -> !"CANCELLED".equalsIgnoreCase(b.getStatus()))
                .map(b -> b.getTotalAmount() != null ? b.getTotalAmount() : BigDecimal.ZERO)
                .reduce(BigDecimal.ZERO, BigDecimal::add);

        Map<String, Object> out = new LinkedHashMap<>();
        out.put("role", role);
        out.put("period", normPeriod);
        out.put("visitType", normVisit);
        out.put("totalBookings", filteredBookings.size());
        out.put("pendingBookings", pendingBookings);
        out.put("confirmedBookings", confirmedBookings);
        out.put("collectedBookings", collectedBookings);
        out.put("processingBookings", processingBookings);
        out.put("reportReadyBookings", reportReadyBookings);
        out.put("cancelledBookings", cancelledBookings);
        out.put("homeVisits", homeVisits);
        out.put("centreVisits", centreVisits);
        out.put("collectionRevenue", collectionRevenue);
        out.put("chartSeries", buildChartSeries(filteredBookings, normPeriod, today));
        out.put("recentBookings", filteredBookings.stream().limit(8).toList());

        if ("SUPER_ADMIN".equals(role) || "ADMIN".equals(role) || "PATHOLOGIST".equals(role)) {
            var allRx = prescriptions.findAll(Sort.by(Sort.Direction.DESC, "createdAt")).stream()
                    .filter(rx -> matchesDate(rx.getCreatedAt() != null ? rx.getCreatedAt().toLocalDate() : today, normPeriod, today))
                    .toList();
            out.put("totalPrescriptions", allRx.size());
            out.put("openPrescriptions", allRx.stream().filter(r -> "RECEIVED".equalsIgnoreCase(r.getStatus())).count());
        }
        if ("SUPER_ADMIN".equals(role) || "ADMIN".equals(role)) {
            var allInq = inquiries.findAll(Sort.by(Sort.Direction.DESC, "createdAt")).stream()
                    .filter(i -> matchesDate(i.getCreatedAt() != null ? i.getCreatedAt().toLocalDate() : today, normPeriod, today))
                    .toList();
            out.put("totalInquiries", allInq.size());
            out.put("openInquiries", allInq.stream().filter(i -> "NEW".equalsIgnoreCase(i.getStatus())).count());
            out.put("totalPackages", packages.count());
            out.put("totalTests", tests.count());
            out.put("totalOffers", offers.count());
            out.put("totalSections", homeSections.count());
            out.put("recentInquiries", allInq.stream().limit(5).toList());
        }
        if ("SUPER_ADMIN".equals(role)) {
            out.put("activeStaffCount", staffUsers.findByActiveTrueOrderByRoleAscFullNameAsc().size());
            out.put("totalStaffCount", staffUsers.count());
        }
        return out;
    }

    private boolean matchesPeriod(Booking b, String period, LocalDate today) {
        if ("ALL".equals(period)) return true;
        LocalDate created = b.getCreatedAt() != null ? b.getCreatedAt().toLocalDate() : null;
        LocalDate pref = b.getPreferredDate();
        return (created != null && matchesDate(created, period, today))
                || (pref != null && matchesDate(pref, period, today));
    }

    private boolean matchesDate(LocalDate d, String period, LocalDate today) {
        return switch (period) {
            case "TODAY" -> d.equals(today);
            case "WEEKLY" -> !d.isBefore(today.minusDays(6)) && !d.isAfter(today.plusDays(1));
            case "MONTHLY" -> d.getYear() == today.getYear() && d.getMonth() == today.getMonth();
            case "YEARLY" -> d.getYear() == today.getYear();
            default -> true;
        };
    }

    private List<Map<String, Object>> buildChartSeries(List<Booking> list, String period, LocalDate today) {
        record Bucket(String label, List<Booking> items) {}
        List<Bucket> buckets = new ArrayList<>();

        switch (period) {
            case "TODAY" -> {
                String[] labels = {"06–09 AM", "09–12 PM", "12–03 PM", "03–06 PM", "06–09 PM", "Other"};
                for (String lbl : labels) buckets.add(new Bucket(lbl, new ArrayList<>()));
                for (Booking b : list) {
                    int idx = slotBucketIndex(b);
                    buckets.get(idx).items().add(b);
                }
            }
            case "WEEKLY" -> {
                for (int i = 6; i >= 0; i--) {
                    LocalDate day = today.minusDays(i);
                    List<Booking> dayItems = list.stream().filter(b -> effectiveDate(b, today).equals(day)).toList();
                    buckets.add(new Bucket(day.format(DAY_FMT), dayItems));
                }
            }
            case "MONTHLY" -> {
                LocalDate monthStart = today.withDayOfMonth(1);
                int daysInMonth = today.lengthOfMonth();
                for (int start = 1; start <= daysInMonth; start += 7) {
                    int end = Math.min(daysInMonth, start + 6);
                    LocalDate from = monthStart.withDayOfMonth(start);
                    LocalDate to = monthStart.withDayOfMonth(end);
                    List<Booking> wkItems = list.stream().filter(b -> {
                        LocalDate d = effectiveDate(b, today);
                        return !d.isBefore(from) && !d.isAfter(to);
                    }).toList();
                    buckets.add(new Bucket(start + "–" + end + " " + monthStart.format(DateTimeFormatter.ofPattern("MMM")), wkItems));
                }
            }
            case "YEARLY" -> {
                for (int m = 1; m <= 12; m++) {
                    YearMonth ym = YearMonth.of(today.getYear(), m);
                    List<Booking> mItems = list.stream().filter(b -> YearMonth.from(effectiveDate(b, today)).equals(ym)).toList();
                    buckets.add(new Bucket(ym.format(DateTimeFormatter.ofPattern("MMM")), mItems));
                }
            }
            default -> {
                for (int i = 5; i >= 0; i--) {
                    YearMonth ym = YearMonth.from(today).minusMonths(i);
                    List<Booking> mItems = list.stream().filter(b -> YearMonth.from(effectiveDate(b, today)).equals(ym)).toList();
                    buckets.add(new Bucket(ym.format(MONTH_FMT), mItems));
                }
            }
        }

        List<Map<String, Object>> series = new ArrayList<>();
        for (Bucket bk : buckets) {
            long total = bk.items().size();
            long collected = bk.items().stream().filter(b ->
                    "SAMPLE_COLLECTED".equalsIgnoreCase(b.getStatus())
                            || "PROCESSING".equalsIgnoreCase(b.getStatus())
                            || "REPORT_READY".equalsIgnoreCase(b.getStatus())).count();
            long pendingVisits = bk.items().stream().filter(b ->
                    "PENDING".equalsIgnoreCase(b.getStatus())
                            || "CONFIRMED".equalsIgnoreCase(b.getStatus())).count();
            long reportsReady = bk.items().stream().filter(b ->
                    "REPORT_READY".equalsIgnoreCase(b.getStatus())).count();
            BigDecimal rev = bk.items().stream()
                    .filter(b -> !"CANCELLED".equalsIgnoreCase(b.getStatus()))
                    .map(b -> b.getTotalAmount() != null ? b.getTotalAmount() : BigDecimal.ZERO)
                    .reduce(BigDecimal.ZERO, BigDecimal::add);

            Map<String, Object> pt = new LinkedHashMap<>();
            pt.put("label", bk.label());
            pt.put("totalVisits", total);
            pt.put("samplesCollected", collected);
            pt.put("pendingVisits", pendingVisits);
            pt.put("reportsReady", reportsReady);
            pt.put("revenue", rev);
            series.add(pt);
        }
        return series;
    }

    private LocalDate effectiveDate(Booking b, LocalDate fallback) {
        if (b.getCreatedAt() != null) return b.getCreatedAt().toLocalDate();
        return b.getPreferredDate() != null ? b.getPreferredDate() : fallback;
    }

    private int slotBucketIndex(Booking b) {
        String slot = b.getTimeSlot() != null ? b.getTimeSlot().toUpperCase() : "";
        if (slot.contains("06:00") || slot.contains("08:00 AM")) return 0;
        if (slot.contains("10:00")) return 1;
        if (slot.contains("12:00") || slot.contains("02:00")) return 2;
        if (slot.contains("04:00")) return 3;
        if (slot.contains("06:00 PM") || slot.contains("07:00 PM")) return 4;
        if (b.getCreatedAt() != null) {
            int hr = b.getCreatedAt().getHour();
            if (hr >= 6 && hr < 9) return 0;
            if (hr >= 9 && hr < 12) return 1;
            if (hr >= 12 && hr < 15) return 2;
            if (hr >= 15 && hr < 18) return 3;
            if (hr >= 18 && hr < 21) return 4;
        }
        return 5;
    }
}
