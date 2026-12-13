package com.aarogyam.web;

import com.aarogyam.model.CatalogCategory;
import com.aarogyam.model.HealthPackage;
import com.aarogyam.model.LabTest;
import com.aarogyam.model.PromoOffer;
import com.aarogyam.repo.CatalogCategoryRepository;
import com.aarogyam.repo.HealthPackageRepository;
import com.aarogyam.repo.LabTestRepository;
import com.aarogyam.repo.PromoOfferRepository;
import jakarta.servlet.http.HttpServletRequest;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/admin")
public class AdminCatalogController {
    private final HealthPackageRepository packages;
    private final LabTestRepository tests;
    private final PromoOfferRepository offers;
    private final CatalogCategoryRepository categories;
    private final AuditLogService audit;
    private final AppProperties props;

    public AdminCatalogController(
            HealthPackageRepository packages,
            LabTestRepository tests,
            PromoOfferRepository offers,
            CatalogCategoryRepository categories,
            AuditLogService audit,
            AppProperties props) {
        this.packages = packages;
        this.tests = tests;
        this.offers = offers;
        this.categories = categories;
        this.audit = audit;
        this.props = props;
    }

    // ---- HEALTH PACKAGES ----
    @GetMapping("/packages")
    public Object listPackages(
            @RequestParam(required = false) Integer limit,
            @RequestParam(required = false) Long offset,
            @RequestParam(required = false) String category) {
        var sort = Sort.by("displayOrder").ascending().and(Sort.by("id").ascending());
        if (limit == null && offset == null) {
            return packages.findAll(sort);
        }
        Specification<HealthPackage> spec = (root, query, cb) ->
                (category == null || category.isBlank() || "ALL".equalsIgnoreCase(category))
                        ? cb.conjunction()
                        : cb.equal(cb.upper(root.get("category")), category.trim().toUpperCase());
        var pageReq = OffsetLimitPageable.of(limit, offset, props, sort);
        Page<HealthPackage> page = packages.findAll(spec, pageReq);
        return PagedResult.from(page, pageReq.getPageSize(), pageReq.getOffset());
    }

    @PostMapping("/packages")
    public HealthPackage createPackage(@RequestBody HealthPackage body, HttpServletRequest req) {
        body.setId(null);
        HealthPackage saved = packages.save(body);
        audit.log(req, "CREATE_PACKAGE", "PACKAGE", saved.getId(), "Created package: " + saved.getName());
        return saved;
    }

    @PutMapping("/packages/{id}")
    public ResponseEntity<HealthPackage> updatePackage(@PathVariable Long id, @RequestBody HealthPackage body, HttpServletRequest req) {
        if (!packages.existsById(id)) return ResponseEntity.notFound().build();
        body.setId(id);
        HealthPackage saved = packages.save(body);
        audit.log(req, "UPDATE_PACKAGE", "PACKAGE", saved.getId(), "Updated package: " + saved.getName());
        return ResponseEntity.ok(saved);
    }

    @DeleteMapping("/packages/{id}")
    public ResponseEntity<Void> deletePackage(@PathVariable Long id, HttpServletRequest req) {
        if (!packages.existsById(id)) return ResponseEntity.notFound().build();
        packages.deleteById(id);
        audit.log(req, "DELETE_PACKAGE", "PACKAGE", id, "Deleted package #" + id);
        return ResponseEntity.noContent().build();
    }

    // ---- LAB TESTS ----
    @GetMapping("/tests")
    public Object listTests(
            @RequestParam(required = false) Integer limit,
            @RequestParam(required = false) Long offset,
            @RequestParam(required = false) String category) {
        var sort = Sort.by("displayOrder").ascending().and(Sort.by("id").ascending());
        if (limit == null && offset == null) {
            return tests.findAll(sort);
        }
        Specification<LabTest> spec = (root, query, cb) ->
                (category == null || category.isBlank() || "ALL".equalsIgnoreCase(category))
                        ? cb.conjunction()
                        : cb.equal(cb.upper(root.get("category")), category.trim().toUpperCase());
        var pageReq = OffsetLimitPageable.of(limit, offset, props, sort);
        Page<LabTest> page = tests.findAll(spec, pageReq);
        return PagedResult.from(page, pageReq.getPageSize(), pageReq.getOffset());
    }

    @PostMapping("/tests")
    public LabTest createTest(@RequestBody LabTest body, HttpServletRequest req) {
        body.setId(null);
        LabTest saved = tests.save(body);
        audit.log(req, "CREATE_TEST", "TEST", saved.getId(), "Created lab test: " + saved.getName());
        return saved;
    }

    @PutMapping("/tests/{id}")
    public ResponseEntity<LabTest> updateTest(@PathVariable Long id, @RequestBody LabTest body, HttpServletRequest req) {
        if (!tests.existsById(id)) return ResponseEntity.notFound().build();
        body.setId(id);
        LabTest saved = tests.save(body);
        audit.log(req, "UPDATE_TEST", "TEST", saved.getId(), "Updated lab test: " + saved.getName());
        return ResponseEntity.ok(saved);
    }

    @DeleteMapping("/tests/{id}")
    public ResponseEntity<Void> deleteTest(@PathVariable Long id, HttpServletRequest req) {
        if (!tests.existsById(id)) return ResponseEntity.notFound().build();
        tests.deleteById(id);
        audit.log(req, "DELETE_TEST", "TEST", id, "Deleted lab test #" + id);
        return ResponseEntity.noContent().build();
    }

    // ---- PROMO OFFERS ----
    @GetMapping("/offers")
    public Object listOffers(
            @RequestParam(required = false) Integer limit,
            @RequestParam(required = false) Long offset) {
        var sort = Sort.by("displayOrder").ascending().and(Sort.by("id").ascending());
        if (limit == null && offset == null) {
            return offers.findAll(sort);
        }
        var pageReq = OffsetLimitPageable.of(limit, offset, props, sort);
        Page<PromoOffer> page = offers.findAll(pageReq);
        return PagedResult.from(page, pageReq.getPageSize(), pageReq.getOffset());
    }

    @PostMapping("/offers")
    public PromoOffer createOffer(@RequestBody PromoOffer body, HttpServletRequest req) {
        body.setId(null);
        if (body.getCode() != null) body.setCode(body.getCode().trim().toUpperCase());
        PromoOffer saved = offers.save(body);
        audit.log(req, "CREATE_OFFER", "OFFER", saved.getId(), "Created promo offer: " + saved.getCode());
        return saved;
    }

    @PutMapping("/offers/{id}")
    public ResponseEntity<PromoOffer> updateOffer(@PathVariable Long id, @RequestBody PromoOffer body, HttpServletRequest req) {
        if (!offers.existsById(id)) return ResponseEntity.notFound().build();
        body.setId(id);
        if (body.getCode() != null) body.setCode(body.getCode().trim().toUpperCase());
        PromoOffer saved = offers.save(body);
        audit.log(req, "UPDATE_OFFER", "OFFER", saved.getId(), "Updated promo offer: " + saved.getCode());
        return ResponseEntity.ok(saved);
    }

    @DeleteMapping("/offers/{id}")
    public ResponseEntity<Void> deleteOffer(@PathVariable Long id, HttpServletRequest req) {
        if (!offers.existsById(id)) return ResponseEntity.notFound().build();
        offers.deleteById(id);
        audit.log(req, "DELETE_OFFER", "OFFER", id, "Deleted promo offer #" + id);
        return ResponseEntity.noContent().build();
    }

    // ---- CATALOG CATEGORIES ----
    @GetMapping("/categories")
    public Object listCategories(
            @RequestParam(required = false) String type,
            @RequestParam(required = false) Integer limit,
            @RequestParam(required = false) Long offset) {
        var sort = Sort.by("categoryType").ascending().and(Sort.by("displayOrder").ascending()).and(Sort.by("id").ascending());
        boolean paged = limit != null || offset != null;

        List<CatalogCategory> list;
        Page<CatalogCategory> page = null;
        int safeLimit = 0;
        long safeOffset = 0;
        if (paged) {
            Specification<CatalogCategory> spec = (root, query, cb) ->
                    (type == null || type.isBlank() || "ALL".equalsIgnoreCase(type))
                            ? cb.conjunction()
                            : cb.equal(cb.upper(root.get("categoryType")), type.trim().toUpperCase());
            var pageReq = OffsetLimitPageable.of(limit, offset, props, sort);
            safeLimit = pageReq.getPageSize();
            safeOffset = pageReq.getOffset();
            page = categories.findAll(spec, pageReq);
            list = page.getContent();
        } else {
            list = (type != null && !type.isBlank() && !"ALL".equalsIgnoreCase(type))
                    ? categories.findByCategoryTypeIgnoreCaseOrderByDisplayOrderAscIdAsc(type.trim())
                    : categories.findAll(sort);
        }

        Map<String, Long> pkgCounts = packages.findAll().stream()
                .filter(p -> p.getCategory() != null)
                .collect(Collectors.groupingBy(p -> p.getCategory().trim().toUpperCase(), Collectors.counting()));
        Map<String, Long> testCounts = tests.findAll().stream()
                .filter(t -> t.getCategory() != null)
                .collect(Collectors.groupingBy(t -> t.getCategory().trim().toUpperCase(), Collectors.counting()));

        for (CatalogCategory c : list) {
            String key = c.getCode() != null ? c.getCode().trim().toUpperCase() : "";
            long count = "PACKAGE".equalsIgnoreCase(c.getCategoryType())
                    ? pkgCounts.getOrDefault(key, 0L)
                    : testCounts.getOrDefault(key, 0L);
            c.setItemCount(count);
        }
        return paged ? PagedResult.from(page, safeLimit, safeOffset, Map.of("totalAll", categories.count())) : list;
    }

    @PostMapping("/categories")
    public ResponseEntity<?> createCategory(@RequestBody CatalogCategory body, HttpServletRequest req) {
        String type = body.getCategoryType() != null ? body.getCategoryType().trim().toUpperCase() : "PACKAGE";
        if (!"PACKAGE".equals(type) && !"TEST".equals(type)) type = "PACKAGE";
        String rawCode = body.getCode() != null ? body.getCode().trim() : "";
        if (rawCode.isBlank()) {
            return ResponseEntity.badRequest().body(Map.of("message", "Category code is required."));
        }
        String code = "PACKAGE".equals(type) ? rawCode.toUpperCase() : rawCode;
        if (categories.findFirstByCategoryTypeIgnoreCaseAndCodeIgnoreCase(type, code).isPresent()) {
            return ResponseEntity.status(HttpStatus.CONFLICT).body(Map.of("message", "Category code '" + code + "' already exists for " + type));
        }

        body.setId(null);
        body.setCategoryType(type);
        body.setCode(code);
        if (body.getDisplayName() == null || body.getDisplayName().isBlank()) body.setDisplayName(code);
        CatalogCategory saved = categories.save(body);
        audit.log(req, "CREATE_CATEGORY", "CATEGORY", saved.getId(), "Created " + type + " category: " + saved.getCode());
        return ResponseEntity.status(HttpStatus.CREATED).body(saved);
    }

    @PutMapping("/categories/{id}")
    public ResponseEntity<?> updateCategory(@PathVariable Long id, @RequestBody CatalogCategory body, HttpServletRequest req) {
        var existingOpt = categories.findById(id);
        if (existingOpt.isEmpty()) return ResponseEntity.notFound().build();
        CatalogCategory existing = existingOpt.get();

        String type = existing.getCategoryType();
        String oldCode = existing.getCode();
        String rawCode = body.getCode() != null ? body.getCode().trim() : oldCode;
        if (rawCode.isBlank()) {
            return ResponseEntity.badRequest().body(Map.of("message", "Category code is required."));
        }
        String newCode = "PACKAGE".equalsIgnoreCase(type) ? rawCode.toUpperCase() : rawCode;

        var dup = categories.findFirstByCategoryTypeIgnoreCaseAndCodeIgnoreCase(type, newCode);
        if (dup.isPresent() && !dup.get().getId().equals(id)) {
            return ResponseEntity.status(HttpStatus.CONFLICT).body(Map.of("message", "Category code '" + newCode + "' already exists."));
        }

        existing.setCode(newCode);
        existing.setDisplayName(body.getDisplayName() != null && !body.getDisplayName().isBlank() ? body.getDisplayName().trim() : newCode);
        existing.setDescription(body.getDescription());
        existing.setDisplayOrder(body.getDisplayOrder());
        existing.setActive(body.isActive());
        CatalogCategory saved = categories.save(existing);

        if (oldCode != null && !oldCode.equalsIgnoreCase(newCode)) {
            if ("PACKAGE".equalsIgnoreCase(type)) {
                packages.findAll().stream()
                        .filter(p -> oldCode.equalsIgnoreCase(p.getCategory()))
                        .forEach(p -> { p.setCategory(newCode); packages.save(p); });
            } else {
                tests.findAll().stream()
                        .filter(t -> oldCode.equalsIgnoreCase(t.getCategory()))
                        .forEach(t -> { t.setCategory(newCode); tests.save(t); });
            }
        }

        audit.log(req, "UPDATE_CATEGORY", "CATEGORY", saved.getId(), "Updated " + type + " category: " + saved.getCode());
        return ResponseEntity.ok(saved);
    }

    @DeleteMapping("/categories/{id}")
    public ResponseEntity<?> deleteCategory(@PathVariable Long id, HttpServletRequest req) {
        var existingOpt = categories.findById(id);
        if (existingOpt.isEmpty()) return ResponseEntity.notFound().build();
        CatalogCategory existing = existingOpt.get();
        String type = existing.getCategoryType();
        String code = existing.getCode();

        long inUse = "PACKAGE".equalsIgnoreCase(type)
                ? packages.findAll().stream().filter(p -> code != null && code.equalsIgnoreCase(p.getCategory())).count()
                : tests.findAll().stream().filter(t -> code != null && code.equalsIgnoreCase(t.getCategory())).count();
        if (inUse > 0) {
            return ResponseEntity.status(HttpStatus.CONFLICT)
                    .body(Map.of("message", "Cannot delete '" + code + "': used by " + inUse + " item(s). Reassign or mark Inactive instead."));
        }

        categories.deleteById(id);
        audit.log(req, "DELETE_CATEGORY", "CATEGORY", id, "Deleted " + type + " category: " + code);
        return ResponseEntity.noContent().build();
    }
}
