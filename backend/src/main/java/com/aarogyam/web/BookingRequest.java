package com.aarogyam.web;

import jakarta.validation.constraints.*;
import java.math.BigDecimal;
import java.time.LocalDate;

public record BookingRequest(
        @NotBlank @Size(max = 120) String patientName,
        @NotBlank @Pattern(regexp = "^[6-9]\\d{9}$", message = "Enter a valid 10-digit mobile number") String phone,
        @Email String email,
        @Size(max = 300) String address,
        @Pattern(regexp = "^(\\d{6})?$", message = "Enter a valid 6-digit pincode") String pincode,
        @NotBlank @Pattern(regexp = "TEST|PACKAGE|CART") String itemType,
        @NotNull Long itemId,
        @NotNull @FutureOrPresent LocalDate preferredDate,
        @Size(max = 40) String timeSlot,
        boolean homeCollection,
        @Size(max = 1000) String itemsSummary,
        BigDecimal totalAmount,
        BigDecimal discountAmount,
        @Size(max = 40) String promoCode,
        @Min(1) @Max(10) Integer patientCount,
        @Size(max = 40) String paymentMode) {}
