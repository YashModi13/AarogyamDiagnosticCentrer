package com.aarogyam.web;

import com.aarogyam.model.Booking;
import com.aarogyam.repo.BookingRepository;
import com.aarogyam.repo.CollectionSlotRepository;
import jakarta.validation.Valid;
import java.math.BigDecimal;
import java.util.LinkedHashMap;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/bookings")
public class BookingController {
    private final BookingRepository bookings;
    private final CollectionSlotRepository slots;
    private final AppProperties props;
    private final NotificationService notificationService;
    private final StaffNotificationService staffNotifications;

    public BookingController(
            BookingRepository bookings,
            CollectionSlotRepository slots,
            AppProperties props,
            NotificationService notificationService,
            StaffNotificationService staffNotifications) {
        this.bookings = bookings;
        this.slots = slots;
        this.props = props;
        this.notificationService = notificationService;
        this.staffNotifications = staffNotifications;
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public Map<String, Object> create(@Valid @RequestBody BookingRequest r) {
        String defaultSlot = slots.findByActiveTrueOrderByDisplayOrderAscIdAsc().stream()
                .findFirst().map(s -> s.getSlotValue()).orElse(props.getDefaultTimeSlot());

        Booking b = new Booking();
        b.setPatientName(r.patientName().trim());
        b.setPhone(r.phone().trim());
        b.setEmail(r.email() != null && !r.email().isBlank() ? r.email().trim() : null);
        b.setAddress(r.address() != null ? r.address().trim() : null);
        b.setPincode(r.pincode() != null && !r.pincode().isBlank() ? r.pincode().trim() : null);
        b.setItemType(r.itemType());
        b.setItemId(r.itemId());
        b.setPreferredDate(r.preferredDate());
        b.setTimeSlot(r.timeSlot() != null && !r.timeSlot().isBlank() ? r.timeSlot() : defaultSlot);
        b.setHomeCollection(r.homeCollection());
        b.setItemsSummary(r.itemsSummary());
        b.setTotalAmount(r.totalAmount());
        b.setDiscountAmount(r.discountAmount() != null ? r.discountAmount() : BigDecimal.ZERO);
        b.setPromoCode(r.promoCode() != null && !r.promoCode().isBlank() ? r.promoCode().trim().toUpperCase() : null);
        b.setPatientCount(r.patientCount() != null ? r.patientCount() : 1);
        b.setPaymentMode(r.paymentMode() != null && !r.paymentMode().isBlank() ? r.paymentMode() : props.getDefaultPaymentMode());
        b.setStatus(props.getDefaultBookingStatus());
        Booking saved = bookings.save(b);

        var notif = notificationService.notifyBookingStatus(saved);
        staffNotifications.notifyRoles(
                java.util.Set.of("SUPER_ADMIN", "ADMIN", "PHLEBOTOMIST"),
                "BOOKING", "INFO",
                "New Booking #" + saved.getId() + " (" + (saved.isHomeCollection() ? "Home" : "Centre") + ")",
                saved.getPatientName() + " booked for " + saved.getPreferredDate() + " (" + saved.getTimeSlot() + ").",
                "BOOKING", saved.getId());

        Map<String, Object> res = new LinkedHashMap<>();
        res.put("bookingId", saved.getId());
        res.put("status", saved.getStatus());
        res.put("preferredDate", saved.getPreferredDate().toString());
        res.put("timeSlot", saved.getTimeSlot());
        res.put("phone", saved.getPhone());
        res.put("notificationMessage", notif.getMessage());
        return res;
    }

    @GetMapping("/track")
    public ResponseEntity<Map<String, Object>> track(@RequestParam Long bookingId,
                                                     @RequestParam String phone) {
        return bookings.findByIdAndPhone(bookingId, phone.trim())
                .map(b -> {
                    Map<String, Object> res = new LinkedHashMap<>();
                    res.put("bookingId", b.getId());
                    res.put("patientName", b.getPatientName());
                    res.put("phone", b.getPhone());
                    res.put("itemType", b.getItemType());
                    res.put("itemsSummary", b.getItemsSummary() != null ? b.getItemsSummary() : (b.getItemType() + " #" + b.getItemId()));
                    res.put("preferredDate", b.getPreferredDate().toString());
                    res.put("timeSlot", b.getTimeSlot() != null ? b.getTimeSlot() : props.getDefaultTimeSlot());
                    res.put("homeCollection", b.isHomeCollection());
                    res.put("pincode", b.getPincode());
                    res.put("totalAmount", b.getTotalAmount());
                    res.put("discountAmount", b.getDiscountAmount());
                    res.put("promoCode", b.getPromoCode());
                    res.put("patientCount", b.getPatientCount());
                    res.put("paymentMode", b.getPaymentMode());
                    res.put("status", b.getStatus());
                    res.put("createdAt", b.getCreatedAt().toString());
                    return ResponseEntity.ok(res);
                })
                .orElseGet(() -> ResponseEntity.status(HttpStatus.NOT_FOUND)
                        .body(Map.of("message", "No booking found matching the provided Booking ID and mobile number.")));
    }
}
