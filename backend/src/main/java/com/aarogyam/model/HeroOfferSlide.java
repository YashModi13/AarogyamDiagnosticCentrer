package com.aarogyam.model;

import com.fasterxml.jackson.annotation.JsonIgnore;
import jakarta.persistence.*;

@Entity
@Table(name = "hero_offer_slide", schema = "cms")
public class HeroOfferSlide {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @Column(name = "badge_primary") private String badgePrimary;
    @Column(name = "badge_secondary") private String badgeSecondary;
    @Column(name = "badge_secondary_style") private String badgeSecondaryStyle;
    private String title;
    private String subtitle;
    @Column(name = "theme_class") private String themeClass;
    @Column(name = "cta_label") private String ctaLabel;
    @Column(name = "cta_route") private String ctaRoute;
    @Column(name = "cta_query") private String ctaQuery;
    @Column(name = "chip_tags") private String chipTags;
    @Column(name = "trust_items") private String trustItems;
    @Column(name = "show_featured_packages") private boolean showFeaturedPackages;
    @Column(name = "package_category_filter") private String packageCategoryFilter;
    @Column(name = "poster_mode") private String posterMode = "TEXT_GRADIENT";
    @Column(name = "image_url") private String imageUrl;
    @Column(name = "image_name") private String imageName;
    @Column(name = "image_content_type") private String imageContentType;
    @JsonIgnore
    @Column(name = "image_data") private byte[] imageData;
    @Column(name = "display_order") private int displayOrder;
    @Column(name = "is_active") private boolean active = true;

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }
    public String getBadgePrimary() { return badgePrimary; }
    public void setBadgePrimary(String badgePrimary) { this.badgePrimary = badgePrimary; }
    public String getBadgeSecondary() { return badgeSecondary; }
    public void setBadgeSecondary(String badgeSecondary) { this.badgeSecondary = badgeSecondary; }
    public String getBadgeSecondaryStyle() { return badgeSecondaryStyle; }
    public void setBadgeSecondaryStyle(String badgeSecondaryStyle) { this.badgeSecondaryStyle = badgeSecondaryStyle; }
    public String getTitle() { return title; }
    public void setTitle(String title) { this.title = title; }
    public String getSubtitle() { return subtitle; }
    public void setSubtitle(String subtitle) { this.subtitle = subtitle; }
    public String getThemeClass() { return themeClass; }
    public void setThemeClass(String themeClass) { this.themeClass = themeClass; }
    public String getCtaLabel() { return ctaLabel; }
    public void setCtaLabel(String ctaLabel) { this.ctaLabel = ctaLabel; }
    public String getCtaRoute() { return ctaRoute; }
    public void setCtaRoute(String ctaRoute) { this.ctaRoute = ctaRoute; }
    public String getCtaQuery() { return ctaQuery; }
    public void setCtaQuery(String ctaQuery) { this.ctaQuery = ctaQuery; }
    public String getChipTags() { return chipTags; }
    public void setChipTags(String chipTags) { this.chipTags = chipTags; }
    public String getTrustItems() { return trustItems; }
    public void setTrustItems(String trustItems) { this.trustItems = trustItems; }
    public boolean isShowFeaturedPackages() { return showFeaturedPackages; }
    public void setShowFeaturedPackages(boolean showFeaturedPackages) { this.showFeaturedPackages = showFeaturedPackages; }
    public String getPackageCategoryFilter() { return packageCategoryFilter; }
    public void setPackageCategoryFilter(String packageCategoryFilter) { this.packageCategoryFilter = packageCategoryFilter; }
    public String getPosterMode() { return posterMode; }
    public void setPosterMode(String posterMode) { this.posterMode = posterMode; }
    public String getImageUrl() { return imageUrl; }
    public void setImageUrl(String imageUrl) { this.imageUrl = imageUrl; }
    public String getImageName() { return imageName; }
    public void setImageName(String imageName) { this.imageName = imageName; }
    public String getImageContentType() { return imageContentType; }
    public void setImageContentType(String imageContentType) { this.imageContentType = imageContentType; }
    public byte[] getImageData() { return imageData; }
    public void setImageData(byte[] imageData) { this.imageData = imageData; }
    public boolean isHasUploadedImage() { return imageData != null && imageData.length > 0; }
    public int getDisplayOrder() { return displayOrder; }
    public void setDisplayOrder(int displayOrder) { this.displayOrder = displayOrder; }
    public boolean isActive() { return active; }
    public void setActive(boolean active) { this.active = active; }
}
