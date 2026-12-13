package com.aarogyam.web;

import com.aarogyam.model.*;
import com.aarogyam.repo.*;
import jakarta.servlet.http.HttpServletRequest;
import java.util.List;
import java.util.Map;
import org.springframework.data.domain.Sort;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

@RestController
@RequestMapping("/api/admin/cms")
public class AdminCmsController {
    private static final Sort ORDER_SORT = Sort.by("displayOrder").ascending().and(Sort.by("id").ascending());

    private final SiteSettingRepository settings;
    private final NavLinkRepository navLinks;
    private final HomeSectionRepository homeSections;
    private final HeroOfferSlideRepository heroSlides;
    private final TrustMetricRepository metrics;
    private final WorkflowStepRepository steps;
    private final AdvantageItemRepository advantages;
    private final FaqItemRepository faqs;
    private final PartnerModelRepository partnerModels;
    private final ServiceableCityRepository cities;
    private final CollectionSlotRepository slots;
    private final AuditLogService audit;

    public AdminCmsController(
            SiteSettingRepository settings,
            NavLinkRepository navLinks,
            HomeSectionRepository homeSections,
            HeroOfferSlideRepository heroSlides,
            TrustMetricRepository metrics,
            WorkflowStepRepository steps,
            AdvantageItemRepository advantages,
            FaqItemRepository faqs,
            PartnerModelRepository partnerModels,
            ServiceableCityRepository cities,
            CollectionSlotRepository slots,
            AuditLogService audit) {
        this.settings = settings;
        this.navLinks = navLinks;
        this.homeSections = homeSections;
        this.heroSlides = heroSlides;
        this.metrics = metrics;
        this.steps = steps;
        this.advantages = advantages;
        this.faqs = faqs;
        this.partnerModels = partnerModels;
        this.cities = cities;
        this.slots = slots;
        this.audit = audit;
    }

    // ---- SITE SETTINGS ----
    @GetMapping("/settings")
    public List<SiteSetting> listSettings() { return settings.findAll(Sort.by("settingKey").ascending()); }

    @PutMapping("/settings")
    public List<SiteSetting> saveSettings(@RequestBody List<SiteSetting> items, HttpServletRequest req) {
        List<SiteSetting> saved = settings.saveAll(items);
        audit.log(req, "UPDATE_SETTINGS", "CMS", "SITE_SETTINGS", "Updated " + saved.size() + " site setting(s)");
        return saved;
    }

    // ---- NAV LINKS ----
    @GetMapping("/nav-links")
    public List<NavLink> listNavLinks() { return navLinks.findAll(ORDER_SORT); }

    @PostMapping("/nav-links")
    public NavLink createNavLink(@RequestBody NavLink b, HttpServletRequest req) {
        b.setId(null);
        NavLink saved = navLinks.save(b);
        audit.log(req, "CREATE_NAV_LINK", "CMS", saved.getId(), "Created nav link: " + saved.getLabel());
        return saved;
    }

    @PutMapping("/nav-links/{id}")
    public ResponseEntity<NavLink> updateNavLink(@PathVariable Long id, @RequestBody NavLink b, HttpServletRequest req) {
        if (!navLinks.existsById(id)) return ResponseEntity.notFound().build();
        b.setId(id);
        NavLink saved = navLinks.save(b);
        audit.log(req, "UPDATE_NAV_LINK", "CMS", saved.getId(), "Updated nav link: " + saved.getLabel());
        return ResponseEntity.ok(saved);
    }

    @DeleteMapping("/nav-links/{id}")
    public ResponseEntity<Void> deleteNavLink(@PathVariable Long id, HttpServletRequest req) {
        if (!navLinks.existsById(id)) return ResponseEntity.notFound().build();
        navLinks.deleteById(id);
        audit.log(req, "DELETE_NAV_LINK", "CMS", id, "Deleted nav link #" + id);
        return ResponseEntity.noContent().build();
    }

    // ---- HOME SECTIONS & REORDER ----
    @GetMapping("/home-sections")
    public List<HomeSection> listHomeSections() { return homeSections.findAll(ORDER_SORT); }

    @PostMapping("/home-sections")
    public HomeSection createHomeSection(@RequestBody HomeSection b, HttpServletRequest req) {
        b.setId(null);
        HomeSection saved = homeSections.save(b);
        audit.log(req, "CREATE_HOME_SECTION", "CMS", saved.getId(), "Created section: " + saved.getSectionKey());
        return saved;
    }

    @PutMapping("/home-sections/{id}")
    public ResponseEntity<HomeSection> updateHomeSection(@PathVariable Long id, @RequestBody HomeSection b, HttpServletRequest req) {
        if (!homeSections.existsById(id)) return ResponseEntity.notFound().build();
        b.setId(id);
        HomeSection saved = homeSections.save(b);
        audit.log(req, "UPDATE_HOME_SECTION", "CMS", saved.getId(), "Updated section: " + saved.getSectionKey());
        return ResponseEntity.ok(saved);
    }

    @PostMapping("/home-sections/reorder")
    public List<HomeSection> reorderHomeSections(@RequestBody List<Map<String, Object>> orderList, HttpServletRequest req) {
        for (Map<String, Object> row : orderList) {
            Long id = Long.valueOf(String.valueOf(row.get("id")));
            int order = Integer.parseInt(String.valueOf(row.get("displayOrder")));
            homeSections.findById(id).ifPresent(sec -> {
                sec.setDisplayOrder(order);
                homeSections.save(sec);
            });
        }
        audit.log(req, "REORDER_SECTIONS", "CMS", "HOME_SECTIONS", "Reordered homepage sections");
        return homeSections.findAll(ORDER_SORT);
    }

    // ---- HERO OFFER SLIDES ----
    @GetMapping("/hero-slides")
    public List<HeroOfferSlide> listHeroSlides() { return heroSlides.findAll(ORDER_SORT); }

    @PostMapping("/hero-slides")
    public HeroOfferSlide createHeroSlide(@RequestBody HeroOfferSlide b, HttpServletRequest req) {
        b.setId(null);
        HeroOfferSlide saved = heroSlides.save(b);
        audit.log(req, "CREATE_HERO_SLIDE", "CMS", saved.getId(), "Created hero slide: " + saved.getTitle());
        return saved;
    }

    @PutMapping("/hero-slides/{id}")
    public ResponseEntity<HeroOfferSlide> updateHeroSlide(@PathVariable Long id, @RequestBody HeroOfferSlide b, HttpServletRequest req) {
        var opt = heroSlides.findById(id);
        if (opt.isEmpty()) return ResponseEntity.notFound().build();
        HeroOfferSlide ex = opt.get();
        ex.setBadgePrimary(b.getBadgePrimary());
        ex.setBadgeSecondary(b.getBadgeSecondary());
        ex.setBadgeSecondaryStyle(b.getBadgeSecondaryStyle());
        ex.setTitle(b.getTitle());
        ex.setSubtitle(b.getSubtitle());
        ex.setThemeClass(b.getThemeClass());
        ex.setCtaLabel(b.getCtaLabel());
        ex.setCtaRoute(b.getCtaRoute());
        ex.setCtaQuery(b.getCtaQuery());
        ex.setChipTags(b.getChipTags());
        ex.setTrustItems(b.getTrustItems());
        ex.setShowFeaturedPackages(b.isShowFeaturedPackages());
        ex.setPackageCategoryFilter(b.getPackageCategoryFilter());
        ex.setPosterMode(b.getPosterMode() != null && !b.getPosterMode().isBlank() ? b.getPosterMode().trim().toUpperCase() : "TEXT_GRADIENT");
        if (!ex.isHasUploadedImage() || (b.getImageUrl() != null && !b.getImageUrl().startsWith("/api/site/hero-slides/"))) {
            ex.setImageUrl(b.getImageUrl());
        }
        ex.setDisplayOrder(b.getDisplayOrder());
        ex.setActive(b.isActive());
        HeroOfferSlide saved = heroSlides.save(ex);
        audit.log(req, "UPDATE_HERO_SLIDE", "CMS", saved.getId(), "Updated hero slide: " + saved.getTitle());
        return ResponseEntity.ok(saved);
    }

    @PostMapping(value = "/hero-slides/{id}/image", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<?> uploadHeroSlideImage(
            @PathVariable Long id,
            @RequestParam("file") MultipartFile file,
            HttpServletRequest req) throws Exception {
        var opt = heroSlides.findById(id);
        if (opt.isEmpty()) return ResponseEntity.notFound().build();
        if (file == null || file.isEmpty()) {
            return ResponseEntity.badRequest().body(Map.of("message", "Please choose an image file."));
        }
        HeroOfferSlide s = opt.get();
        s.setImageData(file.getBytes());
        s.setImageName(file.getOriginalFilename());
        s.setImageContentType(file.getContentType() != null ? file.getContentType() : MediaType.IMAGE_PNG_VALUE);
        s.setImageUrl("/api/site/hero-slides/" + s.getId() + "/image?v=" + System.currentTimeMillis());
        if (s.getPosterMode() == null || "TEXT_GRADIENT".equalsIgnoreCase(s.getPosterMode())) {
            s.setPosterMode("IMAGE_OVERLAY");
        }
        HeroOfferSlide saved = heroSlides.save(s);
        audit.log(req, "UPLOAD_HERO_POSTER", "CMS", saved.getId(), "Uploaded poster image: " + saved.getImageName());
        return ResponseEntity.ok(saved);
    }

    @DeleteMapping("/hero-slides/{id}/image")
    public ResponseEntity<HeroOfferSlide> deleteHeroSlideImage(@PathVariable Long id, HttpServletRequest req) {
        var opt = heroSlides.findById(id);
        if (opt.isEmpty()) return ResponseEntity.notFound().build();
        HeroOfferSlide s = opt.get();
        s.setImageData(null);
        s.setImageName(null);
        s.setImageContentType(null);
        s.setImageUrl(null);
        if (!"TEXT_GRADIENT".equalsIgnoreCase(s.getPosterMode())) {
            s.setPosterMode("TEXT_GRADIENT");
        }
        HeroOfferSlide saved = heroSlides.save(s);
        audit.log(req, "DELETE_HERO_POSTER", "CMS", saved.getId(), "Removed uploaded poster image on slide #" + id);
        return ResponseEntity.ok(saved);
    }

    @DeleteMapping("/hero-slides/{id}")
    public ResponseEntity<Void> deleteHeroSlide(@PathVariable Long id, HttpServletRequest req) {
        if (!heroSlides.existsById(id)) return ResponseEntity.notFound().build();
        heroSlides.deleteById(id);
        audit.log(req, "DELETE_HERO_SLIDE", "CMS", id, "Deleted hero slide #" + id);
        return ResponseEntity.noContent().build();
    }

    // ---- TRUST METRICS ----
    @GetMapping("/metrics")
    public List<TrustMetric> listMetrics() { return metrics.findAll(ORDER_SORT); }

    @PostMapping("/metrics")
    public TrustMetric createMetric(@RequestBody TrustMetric b, HttpServletRequest req) {
        b.setId(null);
        TrustMetric saved = metrics.save(b);
        audit.log(req, "CREATE_METRIC", "CMS", saved.getId(), "Created metric: " + saved.getMetricTitle());
        return saved;
    }

    @PutMapping("/metrics/{id}")
    public ResponseEntity<TrustMetric> updateMetric(@PathVariable Long id, @RequestBody TrustMetric b, HttpServletRequest req) {
        if (!metrics.existsById(id)) return ResponseEntity.notFound().build();
        b.setId(id);
        TrustMetric saved = metrics.save(b);
        audit.log(req, "UPDATE_METRIC", "CMS", saved.getId(), "Updated metric: " + saved.getMetricTitle());
        return ResponseEntity.ok(saved);
    }

    @DeleteMapping("/metrics/{id}")
    public ResponseEntity<Void> deleteMetric(@PathVariable Long id, HttpServletRequest req) {
        if (!metrics.existsById(id)) return ResponseEntity.notFound().build();
        metrics.deleteById(id);
        audit.log(req, "DELETE_METRIC", "CMS", id, "Deleted metric #" + id);
        return ResponseEntity.noContent().build();
    }

    // ---- WORKFLOW STEPS ----
    @GetMapping("/workflow-steps")
    public List<WorkflowStep> listSteps() { return steps.findAll(ORDER_SORT); }

    @PostMapping("/workflow-steps")
    public WorkflowStep createStep(@RequestBody WorkflowStep b, HttpServletRequest req) {
        b.setId(null);
        WorkflowStep saved = steps.save(b);
        audit.log(req, "CREATE_STEP", "CMS", saved.getId(), "Created workflow step: " + saved.getTitle());
        return saved;
    }

    @PutMapping("/workflow-steps/{id}")
    public ResponseEntity<WorkflowStep> updateStep(@PathVariable Long id, @RequestBody WorkflowStep b, HttpServletRequest req) {
        if (!steps.existsById(id)) return ResponseEntity.notFound().build();
        b.setId(id);
        WorkflowStep saved = steps.save(b);
        audit.log(req, "UPDATE_STEP", "CMS", saved.getId(), "Updated workflow step: " + saved.getTitle());
        return ResponseEntity.ok(saved);
    }

    @DeleteMapping("/workflow-steps/{id}")
    public ResponseEntity<Void> deleteStep(@PathVariable Long id, HttpServletRequest req) {
        if (!steps.existsById(id)) return ResponseEntity.notFound().build();
        steps.deleteById(id);
        audit.log(req, "DELETE_STEP", "CMS", id, "Deleted workflow step #" + id);
        return ResponseEntity.noContent().build();
    }

    // ---- ADVANTAGES ----
    @GetMapping("/advantages")
    public List<AdvantageItem> listAdvantages() { return advantages.findAll(ORDER_SORT); }

    @PostMapping("/advantages")
    public AdvantageItem createAdvantage(@RequestBody AdvantageItem b, HttpServletRequest req) {
        b.setId(null);
        AdvantageItem saved = advantages.save(b);
        audit.log(req, "CREATE_ADVANTAGE", "CMS", saved.getId(), "Created advantage: " + saved.getTitle());
        return saved;
    }

    @PutMapping("/advantages/{id}")
    public ResponseEntity<AdvantageItem> updateAdvantage(@PathVariable Long id, @RequestBody AdvantageItem b, HttpServletRequest req) {
        if (!advantages.existsById(id)) return ResponseEntity.notFound().build();
        b.setId(id);
        AdvantageItem saved = advantages.save(b);
        audit.log(req, "UPDATE_ADVANTAGE", "CMS", saved.getId(), "Updated advantage: " + saved.getTitle());
        return ResponseEntity.ok(saved);
    }

    @DeleteMapping("/advantages/{id}")
    public ResponseEntity<Void> deleteAdvantage(@PathVariable Long id, HttpServletRequest req) {
        if (!advantages.existsById(id)) return ResponseEntity.notFound().build();
        advantages.deleteById(id);
        audit.log(req, "DELETE_ADVANTAGE", "CMS", id, "Deleted advantage #" + id);
        return ResponseEntity.noContent().build();
    }

    // ---- FAQS ----
    @GetMapping("/faqs")
    public List<FaqItem> listFaqs() { return faqs.findAll(ORDER_SORT); }

    @PostMapping("/faqs")
    public FaqItem createFaq(@RequestBody FaqItem b, HttpServletRequest req) {
        b.setId(null);
        FaqItem saved = faqs.save(b);
        audit.log(req, "CREATE_FAQ", "CMS", saved.getId(), "Created FAQ: " + saved.getQuestion());
        return saved;
    }

    @PutMapping("/faqs/{id}")
    public ResponseEntity<FaqItem> updateFaq(@PathVariable Long id, @RequestBody FaqItem b, HttpServletRequest req) {
        if (!faqs.existsById(id)) return ResponseEntity.notFound().build();
        b.setId(id);
        FaqItem saved = faqs.save(b);
        audit.log(req, "UPDATE_FAQ", "CMS", saved.getId(), "Updated FAQ: " + saved.getQuestion());
        return ResponseEntity.ok(saved);
    }

    @DeleteMapping("/faqs/{id}")
    public ResponseEntity<Void> deleteFaq(@PathVariable Long id, HttpServletRequest req) {
        if (!faqs.existsById(id)) return ResponseEntity.notFound().build();
        faqs.deleteById(id);
        audit.log(req, "DELETE_FAQ", "CMS", id, "Deleted FAQ #" + id);
        return ResponseEntity.noContent().build();
    }

    // ---- PARTNER MODELS ----
    @GetMapping("/partner-models")
    public List<PartnerModel> listPartnerModels() { return partnerModels.findAll(ORDER_SORT); }

    @PostMapping("/partner-models")
    public PartnerModel createPartnerModel(@RequestBody PartnerModel b, HttpServletRequest req) {
        b.setId(null);
        PartnerModel saved = partnerModels.save(b);
        audit.log(req, "CREATE_PARTNER_MODEL", "CMS", saved.getId(), "Created partner model: " + saved.getTitle());
        return saved;
    }

    @PutMapping("/partner-models/{id}")
    public ResponseEntity<PartnerModel> updatePartnerModel(@PathVariable Long id, @RequestBody PartnerModel b, HttpServletRequest req) {
        if (!partnerModels.existsById(id)) return ResponseEntity.notFound().build();
        b.setId(id);
        PartnerModel saved = partnerModels.save(b);
        audit.log(req, "UPDATE_PARTNER_MODEL", "CMS", saved.getId(), "Updated partner model: " + saved.getTitle());
        return ResponseEntity.ok(saved);
    }

    @DeleteMapping("/partner-models/{id}")
    public ResponseEntity<Void> deletePartnerModel(@PathVariable Long id, HttpServletRequest req) {
        if (!partnerModels.existsById(id)) return ResponseEntity.notFound().build();
        partnerModels.deleteById(id);
        audit.log(req, "DELETE_PARTNER_MODEL", "CMS", id, "Deleted partner model #" + id);
        return ResponseEntity.noContent().build();
    }

    // ---- CITIES ----
    @GetMapping("/cities")
    public List<ServiceableCity> listCities() { return cities.findAll(ORDER_SORT); }

    @PostMapping("/cities")
    public ServiceableCity createCity(@RequestBody ServiceableCity b, HttpServletRequest req) {
        b.setId(null);
        ServiceableCity saved = cities.save(b);
        audit.log(req, "CREATE_CITY", "CMS", saved.getId(), "Added city: " + saved.getCityName());
        return saved;
    }

    @PutMapping("/cities/{id}")
    public ResponseEntity<ServiceableCity> updateCity(@PathVariable Long id, @RequestBody ServiceableCity b, HttpServletRequest req) {
        if (!cities.existsById(id)) return ResponseEntity.notFound().build();
        b.setId(id);
        ServiceableCity saved = cities.save(b);
        audit.log(req, "UPDATE_CITY", "CMS", saved.getId(), "Updated city: " + saved.getCityName());
        return ResponseEntity.ok(saved);
    }

    @DeleteMapping("/cities/{id}")
    public ResponseEntity<Void> deleteCity(@PathVariable Long id, HttpServletRequest req) {
        if (!cities.existsById(id)) return ResponseEntity.notFound().build();
        cities.deleteById(id);
        audit.log(req, "DELETE_CITY", "CMS", id, "Deleted city #" + id);
        return ResponseEntity.noContent().build();
    }

    // ---- COLLECTION SLOTS ----
    @GetMapping("/slots")
    public List<CollectionSlot> listSlots() { return slots.findAll(ORDER_SORT); }

    @PostMapping("/slots")
    public CollectionSlot createSlot(@RequestBody CollectionSlot b, HttpServletRequest req) {
        b.setId(null);
        CollectionSlot saved = slots.save(b);
        audit.log(req, "CREATE_SLOT", "CMS", saved.getId(), "Added slot: " + saved.getSlotLabel());
        return saved;
    }

    @PutMapping("/slots/{id}")
    public ResponseEntity<CollectionSlot> updateSlot(@PathVariable Long id, @RequestBody CollectionSlot b, HttpServletRequest req) {
        if (!slots.existsById(id)) return ResponseEntity.notFound().build();
        b.setId(id);
        CollectionSlot saved = slots.save(b);
        audit.log(req, "UPDATE_SLOT", "CMS", saved.getId(), "Updated slot: " + saved.getSlotLabel());
        return ResponseEntity.ok(saved);
    }

    @DeleteMapping("/slots/{id}")
    public ResponseEntity<Void> deleteSlot(@PathVariable Long id, HttpServletRequest req) {
        if (!slots.existsById(id)) return ResponseEntity.notFound().build();
        slots.deleteById(id);
        audit.log(req, "DELETE_SLOT", "CMS", id, "Deleted slot #" + id);
        return ResponseEntity.noContent().build();
    }
}
