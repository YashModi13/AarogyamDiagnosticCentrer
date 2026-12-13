package com.aarogyam.web;

import com.aarogyam.model.CatalogCategory;
import com.aarogyam.model.HealthPackage;
import com.aarogyam.model.LabTest;
import com.aarogyam.model.PromoOffer;
import com.aarogyam.repo.CatalogCategoryRepository;
import com.aarogyam.repo.HealthPackageRepository;
import com.aarogyam.repo.LabTestRepository;
import com.aarogyam.repo.PincodeZoneRepository;
import com.aarogyam.repo.PromoOfferRepository;
import com.aarogyam.repo.ServiceableCityRepository;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api")
public class CatalogController {
    private final LabTestRepository tests;
    private final HealthPackageRepository packages;
    private final PromoOfferRepository offers;
    private final ServiceableCityRepository cities;
    private final PincodeZoneRepository pincodeZones;
    private final CatalogCategoryRepository categories;

    public CatalogController(
            LabTestRepository tests,
            HealthPackageRepository packages,
            PromoOfferRepository offers,
            ServiceableCityRepository cities,
            PincodeZoneRepository pincodeZones,
            CatalogCategoryRepository categories) {
        this.tests = tests;
        this.packages = packages;
        this.offers = offers;
        this.cities = cities;
        this.pincodeZones = pincodeZones;
        this.categories = categories;
    }

    @GetMapping("/tests")
    public List<LabTest> tests(@RequestParam(required = false) String q,
                               @RequestParam(required = false) String category) {
        if (q != null && !q.isBlank()) {
            String term = q.trim();
            return tests.findByActiveTrueAndNameContainingIgnoreCaseOrActiveTrueAndCategoryContainingIgnoreCaseOrderByDisplayOrderAsc(term, term);
        }
        if (category != null && !category.isBlank() && !category.equalsIgnoreCase("ALL")) {
            return tests.findByActiveTrueAndCategoryIgnoreCaseOrderByDisplayOrderAscIdAsc(category.trim());
        }
        return tests.findByActiveTrueOrderByDisplayOrderAscIdAsc();
    }

    @GetMapping("/tests/categories")
    public List<String> testCategories() {
        var cats = categories.findByCategoryTypeIgnoreCaseAndActiveTrueOrderByDisplayOrderAscIdAsc("TEST")
                .stream().map(CatalogCategory::getCode).toList();
        return cats.isEmpty() ? tests.findDistinctActiveCategories() : cats;
    }

    @GetMapping("/packages")
    public List<HealthPackage> packages(@RequestParam(required = false) String category,
                                        @RequestParam(required = false) String q) {
        if (q != null && !q.isBlank()) {
            String term = q.trim();
            return packages.findByActiveTrueAndNameContainingIgnoreCaseOrActiveTrueAndIncludesContainingIgnoreCaseOrderByDisplayOrderAsc(term, term);
        }
        if (category != null && !category.isBlank() && !category.equalsIgnoreCase("ALL")) {
            return packages.findByActiveTrueAndCategoryIgnoreCaseOrderByDisplayOrderAscIdAsc(category.trim());
        }
        return packages.findAll().stream().filter(HealthPackage::isActive)
                .sorted(java.util.Comparator.comparingInt(HealthPackage::getDisplayOrder).thenComparingLong(HealthPackage::getId))
                .toList();
    }

    @GetMapping("/packages/categories")
    public List<String> packageCategories() {
        var cats = categories.findByCategoryTypeIgnoreCaseAndActiveTrueOrderByDisplayOrderAscIdAsc("PACKAGE")
                .stream().map(CatalogCategory::getCode).toList();
        return cats.isEmpty() ? packages.findDistinctActiveCategories() : cats;
    }

    @GetMapping("/categories")
    public List<CatalogCategory> publicCategories(@RequestParam(required = false) String type) {
        if (type != null && !type.isBlank() && !"ALL".equalsIgnoreCase(type)) {
            return categories.findByCategoryTypeIgnoreCaseAndActiveTrueOrderByDisplayOrderAscIdAsc(type.trim());
        }
        return categories.findByActiveTrueOrderByCategoryTypeAscDisplayOrderAscIdAsc();
    }

    @GetMapping("/offers")
    public List<PromoOffer> offers() {
        return offers.findByActiveTrueOrderByDisplayOrderAscIdAsc();
    }

    @GetMapping("/offers/validate")
    public Map<String, Object> validateOffer(@RequestParam String code,
                                             @RequestParam BigDecimal amount) {
        return offers.findByActiveTrueAndCodeIgnoreCase(code.trim())
                .map(offer -> {
                    if (offer.getValidUntil() != null && offer.getValidUntil().isBefore(LocalDate.now())) {
                        return Map.<String, Object>of("valid", false, "message", "Offer code has expired.");
                    }
                    if (amount.compareTo(offer.getMinOrderAmount()) < 0) {
                        return Map.<String, Object>of(
                                "valid", false,
                                "message", "Minimum order of ₹" + offer.getMinOrderAmount().intValue() + " required for " + offer.getCode() + ".");
                    }
                    BigDecimal rawDiscount = amount.multiply(BigDecimal.valueOf(offer.getDiscountPercent()))
                            .divide(BigDecimal.valueOf(100), 0, RoundingMode.HALF_UP);
                    BigDecimal discount = offer.getMaxDiscount().compareTo(BigDecimal.ZERO) > 0
                            ? rawDiscount.min(offer.getMaxDiscount())
                            : rawDiscount;
                    Map<String, Object> ok = new LinkedHashMap<>();
                    ok.put("valid", true);
                    ok.put("code", offer.getCode());
                    ok.put("title", offer.getTitle());
                    ok.put("discountPercent", offer.getDiscountPercent());
                    ok.put("discountAmount", discount);
                    ok.put("finalAmount", amount.subtract(discount).max(BigDecimal.ZERO));
                    ok.put("message", offer.getCode() + " applied! You save ₹" + discount.intValue() + ".");
                    return ok;
                })
                .orElseGet(() -> Map.of("valid", false, "message", "Invalid promo code."));
    }

    @GetMapping("/search")
    public Map<String, Object> search(@RequestParam String q) {
        String term = q == null ? "" : q.trim();
        if (term.isEmpty()) {
            return Map.of("tests", List.of(), "packages", List.of());
        }
        return Map.of(
                "tests", tests.findByActiveTrueAndNameContainingIgnoreCaseOrActiveTrueAndCategoryContainingIgnoreCaseOrderByDisplayOrderAsc(term, term),
                "packages", packages.findByActiveTrueAndNameContainingIgnoreCaseOrActiveTrueAndIncludesContainingIgnoreCaseOrderByDisplayOrderAsc(term, term));
    }

    @GetMapping("/pincode/{pincode}")
    public Map<String, Object> checkPincode(@PathVariable String pincode) {
        if (!pincode.matches("^\\d{6}$") || pincode.startsWith("0")) {
            return Map.of(
                    "serviceable", false,
                    "pincode", pincode,
                    "message", "Please enter a valid 6-digit Indian pincode.");
        }
        return cities.findFirstByActiveTrueAndPincode(pincode)
                .map(c -> Map.<String, Object>of(
                        "serviceable", true,
                        "pincode", c.getPincode(),
                        "city", c.getCityName(),
                        "region", c.getRegionName(),
                        "freeHomeCollection", c.isFreeHomeCollection(),
                        "earliestSlot", c.getEarliestSlot(),
                        "message", "Free Home Sample Collection available at " + c.getPincode() + " (" + c.getRegionName() + ")"))
                .orElseGet(() -> pincodeZones.findByPrefixDigitAndActiveTrue(String.valueOf(pincode.charAt(0)))
                        .map(z -> Map.<String, Object>of(
                                "serviceable", true,
                                "pincode", pincode,
                                "city", z.getCityLabel(),
                                "region", z.getRegionName(),
                                "freeHomeCollection", z.isFreeHomeCollection(),
                                "earliestSlot", z.getEarliestSlot(),
                                "message", "Free Home Sample Collection available at " + pincode + " (" + z.getRegionName() + ")"))
                        .orElseGet(() -> Map.of(
                                "serviceable", false,
                                "pincode", pincode,
                                "message", "Service is currently not active for pincode " + pincode)));
    }
}
