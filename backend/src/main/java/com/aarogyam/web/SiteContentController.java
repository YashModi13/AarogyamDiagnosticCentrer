package com.aarogyam.web;

import com.aarogyam.model.CatalogCategory;
import com.aarogyam.model.LookupOption;
import com.aarogyam.model.NavLink;
import com.aarogyam.model.SiteSetting;
import com.aarogyam.model.TrustMetric;
import com.aarogyam.repo.*;
import java.util.*;
import java.util.concurrent.TimeUnit;
import java.util.stream.Collectors;
import org.springframework.http.CacheControl;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/site")
public class SiteContentController {
    private final SiteSettingRepository settings;
    private final NavLinkRepository navLinks;
    private final HomeSectionRepository homeSections;
    private final HeroOfferSlideRepository heroSlides;
    private final TrustMetricRepository trustMetrics;
    private final WorkflowStepRepository workflowSteps;
    private final AdvantageItemRepository advantages;
    private final FaqItemRepository faqs;
    private final PartnerModelRepository partnerModels;
    private final ServiceableCityRepository cities;
    private final CollectionSlotRepository slots;
    private final PromoOfferRepository offers;
    private final HealthPackageRepository packages;
    private final LabTestRepository tests;
    private final LookupOptionRepository lookups;
    private final CatalogCategoryRepository catalogCategories;

    public SiteContentController(
            SiteSettingRepository settings,
            NavLinkRepository navLinks,
            HomeSectionRepository homeSections,
            HeroOfferSlideRepository heroSlides,
            TrustMetricRepository trustMetrics,
            WorkflowStepRepository workflowSteps,
            AdvantageItemRepository advantages,
            FaqItemRepository faqs,
            PartnerModelRepository partnerModels,
            ServiceableCityRepository cities,
            CollectionSlotRepository slots,
            PromoOfferRepository offers,
            HealthPackageRepository packages,
            LabTestRepository tests,
            LookupOptionRepository lookups,
            CatalogCategoryRepository catalogCategories) {
        this.settings = settings;
        this.navLinks = navLinks;
        this.homeSections = homeSections;
        this.heroSlides = heroSlides;
        this.trustMetrics = trustMetrics;
        this.workflowSteps = workflowSteps;
        this.advantages = advantages;
        this.faqs = faqs;
        this.partnerModels = partnerModels;
        this.cities = cities;
        this.slots = slots;
        this.offers = offers;
        this.packages = packages;
        this.tests = tests;
        this.lookups = lookups;
        this.catalogCategories = catalogCategories;
    }

    @GetMapping("/bootstrap")
    public Map<String, Object> bootstrap() {
        Map<String, String> settingsMap = settings.findAll().stream()
                .collect(Collectors.toMap(SiteSetting::getSettingKey, SiteSetting::getSettingValue, (a, b) -> b, LinkedHashMap::new));

        List<NavLink> allNav = navLinks.findByActiveTrueOrderByDisplayOrderAscIdAsc();
        List<NavLink> headerLinks = allNav.stream().filter(n -> "HEADER".equalsIgnoreCase(n.getLocation())).toList();
        List<NavLink> footerQuick = allNav.stream().filter(n -> "FOOTER_QUICK".equalsIgnoreCase(n.getLocation())).toList();
        List<NavLink> footerNetwork = allNav.stream().filter(n -> "FOOTER_NETWORK".equalsIgnoreCase(n.getLocation())).toList();

        Map<String, List<LookupOption>> groupedLookups = lookups.findByActiveTrueOrderByLookupGroupAscDisplayOrderAscIdAsc()
                .stream().collect(Collectors.groupingBy(LookupOption::getLookupGroup, LinkedHashMap::new, Collectors.toList()));

        Map<String, Object> out = new LinkedHashMap<>();
        out.put("settings", settingsMap);
        out.put("headerLinks", headerLinks);
        out.put("footerQuickLinks", footerQuick);
        out.put("footerNetworkLinks", footerNetwork);
        out.put("cities", cities.findByActiveTrueOrderByDisplayOrderAscIdAsc());
        out.put("slots", slots.findByActiveTrueOrderByDisplayOrderAscIdAsc());
        out.put("offers", offers.findByActiveTrueOrderByDisplayOrderAscIdAsc());
        out.put("lookups", groupedLookups);
        return out;
    }

    @GetMapping("/home")
    public Map<String, Object> home() {
        List<TrustMetric> metrics = trustMetrics.findByActiveTrueOrderByDisplayOrderAscIdAsc();

        Map<String, Object> out = new LinkedHashMap<>();
        out.put("sections", homeSections.findByActiveTrueOrderByDisplayOrderAscIdAsc());
        out.put("heroSlides", heroSlides.findByActiveTrueOrderByDisplayOrderAscIdAsc());
        out.put("whyChooseMetrics", metrics.stream().filter(m -> "WHY_CHOOSE".equalsIgnoreCase(m.getSectionGroup())).toList());
        out.put("infraMetrics", metrics.stream().filter(m -> "INFRASTRUCTURE".equalsIgnoreCase(m.getSectionGroup())).toList());
        out.put("ctaStats", metrics.stream().filter(m -> "CTA_BANNER".equalsIgnoreCase(m.getSectionGroup())).toList());
        out.put("workflowSteps", workflowSteps.findByActiveTrueOrderByDisplayOrderAscIdAsc());
        out.put("advantages", advantages.findByActiveTrueOrderByDisplayOrderAscIdAsc());
        out.put("faqs", faqs.findByActiveTrueOrderByDisplayOrderAscIdAsc());
        out.put("offers", offers.findByActiveTrueOrderByDisplayOrderAscIdAsc());
        out.put("packages", packages.findByActiveTrueOrderByDisplayOrderAscIdAsc());
        out.put("tests", tests.findByActiveTrueOrderByDisplayOrderAscIdAsc());
        var testCats = catalogCategories.findByCategoryTypeIgnoreCaseAndActiveTrueOrderByDisplayOrderAscIdAsc("TEST")
                .stream().map(CatalogCategory::getCode).toList();
        var pkgCats = catalogCategories.findByCategoryTypeIgnoreCaseAndActiveTrueOrderByDisplayOrderAscIdAsc("PACKAGE")
                .stream().map(CatalogCategory::getCode).toList();
        out.put("testCategories", testCats.isEmpty() ? tests.findDistinctActiveCategories() : testCats);
        out.put("packageCategories", pkgCats.isEmpty() ? packages.findDistinctActiveCategories() : pkgCats);
        out.put("categories", catalogCategories.findByActiveTrueOrderByCategoryTypeAscDisplayOrderAscIdAsc());
        return out;
    }

    @GetMapping("/partners")
    public Map<String, Object> partners() {
        return Map.of("models", partnerModels.findByActiveTrueOrderByDisplayOrderAscIdAsc());
    }

    @GetMapping("/hero-slides/{id}/image")
    public ResponseEntity<byte[]> heroSlideImage(@PathVariable Long id) {
        var opt = heroSlides.findById(id);
        if (opt.isEmpty() || opt.get().getImageData() == null) {
            return ResponseEntity.notFound().build();
        }
        var s = opt.get();
        MediaType mt = MediaType.IMAGE_PNG;
        try {
            if (s.getImageContentType() != null) mt = MediaType.parseMediaType(s.getImageContentType());
        } catch (Exception ignored) {}
        return ResponseEntity.ok()
                .cacheControl(CacheControl.maxAge(0, TimeUnit.SECONDS).mustRevalidate())
                .contentType(mt)
                .body(s.getImageData());
    }
}
