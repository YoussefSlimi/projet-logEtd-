package org.logetd.domain.account;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.PrePersist;
import jakarta.persistence.Table;
import org.logetd.domain.user.User;

import java.time.Instant;

/** Critères de recherche persistés en colonnes scalaires, sans JSON ni donnée dérivée inventée. */
@Entity
@Table(name = "saved_searches")
public class SavedSearch {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    @Column(name = "name", length = 80)
    private String name;

    @Column(name = "city", length = 80)
    private String city;

    @Column(name = "district", length = 80)
    private String district;

    @Column(name = "budget_min", length = 30)
    private String budgetMin;

    @Column(name = "budget_max", length = 30)
    private String budgetMax;

    @Column(name = "gender_rule", length = 20)
    private String genderRule;

    @Column(name = "furnished", length = 5)
    private String furnished;

    @Column(name = "charges_included", length = 5)
    private String chargesIncluded;

    @Column(name = "internet_included", length = 5)
    private String internetIncluded;

    @Column(name = "start_date", length = 10)
    private String startDate;

    @Column(name = "end_date", length = 10)
    private String endDate;

    @Column(name = "min_lat")
    private Double minLat;

    @Column(name = "max_lat")
    private Double maxLat;

    @Column(name = "min_lng")
    private Double minLng;

    @Column(name = "max_lng")
    private Double maxLng;

    /** Identifiant maximal publié au moment de la sauvegarde : seuil réel des « nouveaux biens ». */
    @Column(name = "last_seen_listing_id", nullable = false)
    private Long lastSeenListingId = 0L;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    @PrePersist
    void onCreate() {
        if (createdAt == null) {
            createdAt = Instant.now();
        }
        if (lastSeenListingId == null) {
            lastSeenListingId = 0L;
        }
    }

    public Long getId() {
        return id;
    }

    public void setId(Long id) {
        this.id = id;
    }

    public User getUser() {
        return user;
    }

    public void setUser(User user) {
        this.user = user;
    }

    public String getName() {
        return name;
    }

    public void setName(String name) {
        this.name = name;
    }

    public String getCity() {
        return city;
    }

    public void setCity(String city) {
        this.city = city;
    }

    public String getDistrict() {
        return district;
    }

    public void setDistrict(String district) {
        this.district = district;
    }

    public String getBudgetMin() {
        return budgetMin;
    }

    public void setBudgetMin(String budgetMin) {
        this.budgetMin = budgetMin;
    }

    public String getBudgetMax() {
        return budgetMax;
    }

    public void setBudgetMax(String budgetMax) {
        this.budgetMax = budgetMax;
    }

    public String getGenderRule() {
        return genderRule;
    }

    public void setGenderRule(String genderRule) {
        this.genderRule = genderRule;
    }

    public String getFurnished() {
        return furnished;
    }

    public void setFurnished(String furnished) {
        this.furnished = furnished;
    }

    public String getChargesIncluded() {
        return chargesIncluded;
    }

    public void setChargesIncluded(String chargesIncluded) {
        this.chargesIncluded = chargesIncluded;
    }

    public String getInternetIncluded() {
        return internetIncluded;
    }

    public void setInternetIncluded(String internetIncluded) {
        this.internetIncluded = internetIncluded;
    }

    public String getStartDate() {
        return startDate;
    }

    public void setStartDate(String startDate) {
        this.startDate = startDate;
    }

    public String getEndDate() {
        return endDate;
    }

    public void setEndDate(String endDate) {
        this.endDate = endDate;
    }

    public Double getMinLat() {
        return minLat;
    }

    public void setMinLat(Double minLat) {
        this.minLat = minLat;
    }

    public Double getMaxLat() {
        return maxLat;
    }

    public void setMaxLat(Double maxLat) {
        this.maxLat = maxLat;
    }

    public Double getMinLng() {
        return minLng;
    }

    public void setMinLng(Double minLng) {
        this.minLng = minLng;
    }

    public Double getMaxLng() {
        return maxLng;
    }

    public void setMaxLng(Double maxLng) {
        this.maxLng = maxLng;
    }

    public Long getLastSeenListingId() {
        return lastSeenListingId;
    }

    public void setLastSeenListingId(Long lastSeenListingId) {
        this.lastSeenListingId = lastSeenListingId;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }

    public void setCreatedAt(Instant createdAt) {
        this.createdAt = createdAt;
    }
}
