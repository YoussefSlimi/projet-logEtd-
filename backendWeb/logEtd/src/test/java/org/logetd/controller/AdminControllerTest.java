package org.logetd.controller;

import org.junit.jupiter.api.Test;
import org.logetd.domain.user.User;
import org.logetd.domain.user.UserRepository;
import org.logetd.dto.AdminDecisionRequest;
import org.logetd.dto.AdminListingResponse;
import org.logetd.dto.AdminQueueResponse;
import org.logetd.dto.AuditLogPageResponse;
import org.logetd.dto.LatePaymentResponse;
import org.logetd.dto.ReportResponse;
import org.logetd.security.JwtService;
import org.logetd.service.AdminService;
import org.logetd.shared.ListingStatus;
import org.logetd.shared.PaymentStatus;
import org.logetd.shared.PaymentType;
import org.logetd.shared.ReportReason;
import org.logetd.shared.ReportStatus;
import org.logetd.shared.Role;
import org.logetd.shared.UserStatus;
import org.mockito.ArgumentCaptor;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import java.time.Instant;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
class AdminControllerTest {

    @Autowired
    private MockMvc mockMvc;
    @Autowired
    private JwtService jwtService;

    @MockitoBean
    private AdminService adminService;
    @MockitoBean
    private UserRepository userRepository;

    @Test
    void tenantCannotAccessQueue() throws Exception {
        mockMvc.perform(get("/api/v1/admin/queue")
                        .header("Authorization", bearer(1L, Role.TENANT)))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("ACCESS_DENIED"));
    }

    @Test
    void unauthenticatedCannotAccessQueue() throws Exception {
        mockMvc.perform(get("/api/v1/admin/queue"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.code").value("UNAUTHENTICATED"));
    }

    @Test
    void adminGetsQueue() throws Exception {
        when(adminService.queue()).thenReturn(new AdminQueueResponse(List.of(), List.of(), List.of()));

        mockMvc.perform(get("/api/v1/admin/queue")
                        .header("Authorization", bearer(100L, Role.ADMIN)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.pendingListings").isArray())
                .andExpect(jsonPath("$.openReports").isArray())
                .andExpect(jsonPath("$.latePayments").isArray());
    }

    @Test
    void adminValidatesListing() throws Exception {
        when(adminService.validate(any(), eq(5L))).thenReturn(decision());

        mockMvc.perform(post("/api/v1/admin/listings/5/validate")
                        .header("Authorization", bearer(100L, Role.ADMIN)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("PUBLISHED"));
    }

    @Test
    void adminRefusesListingWithReason() throws Exception {
        when(adminService.refuse(any(), eq(5L), any())).thenReturn(
                new AdminListingResponse(5L, "Studio", "Monastir", null, null, 2L, ListingStatus.REFUSED));

        mockMvc.perform(post("/api/v1/admin/listings/5/refuse")
                        .header("Authorization", bearer(100L, Role.ADMIN))
                        .contentType("application/json")
                        .content("{\"reason\":\"Photos trompeuses\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("REFUSED"));

        ArgumentCaptor<AdminDecisionRequest> decision = ArgumentCaptor.forClass(AdminDecisionRequest.class);
        verify(adminService).refuse(any(), eq(5L), decision.capture());
        assertEquals("Photos trompeuses", decision.getValue().reason());
    }

    @Test
    void refusalWithoutReasonReturns400() throws Exception {
        mockMvc.perform(post("/api/v1/admin/listings/5/refuse")
                        .header("Authorization", bearer(100L, Role.ADMIN))
                        .contentType("application/json")
                        .content("{\"reason\":\"\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("VALIDATION_ERROR"));
    }

    @Test
    void adminResolvesReportWithReason() throws Exception {
        when(adminService.resolveReport(any(), eq(20L), any())).thenReturn(resolvedReport());

        mockMvc.perform(post("/api/v1/admin/reports/20/resolve")
                        .header("Authorization", bearer(100L, Role.ADMIN))
                        .contentType("application/json")
                        .content("{\"reason\":\"Fraude confirmée\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("RESOLVED"));

        ArgumentCaptor<org.logetd.dto.AdminActionRequest> action =
                ArgumentCaptor.forClass(org.logetd.dto.AdminActionRequest.class);
        verify(adminService).resolveReport(any(), eq(20L), action.capture());
        assertEquals("Fraude confirmée", action.getValue().reason());
    }

    @Test
    void adminDismissesReportWithReason() throws Exception {
        when(adminService.dismissReport(any(), eq(20L), any())).thenReturn(
                new ReportResponse(20L, 5L, 1L, ReportReason.FAKE_LISTING, "détails",
                        ReportStatus.REJECTED, Instant.now()));

        mockMvc.perform(post("/api/v1/admin/reports/20/dismiss")
                        .header("Authorization", bearer(100L, Role.ADMIN))
                        .contentType("application/json")
                        .content("{\"reason\":\"Signalement infondé\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("REJECTED"));
    }

    @Test
    void adminArchivesLatePaymentWithReason() throws Exception {
        when(adminService.archivePayment(any(), eq(30L), any())).thenReturn(latePaymentResponse(PaymentStatus.ARCHIVED));

        mockMvc.perform(post("/api/v1/admin/payments/30/archive")
                        .header("Authorization", bearer(100L, Role.ADMIN))
                        .contentType("application/json")
                        .content("{\"reason\":\"Classé sans suite\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("ARCHIVED"));
    }

    @Test
    void adminClosesLatePaymentWithReason() throws Exception {
        when(adminService.closePayment(any(), eq(30L), any())).thenReturn(latePaymentResponse(PaymentStatus.CLOSED));

        mockMvc.perform(post("/api/v1/admin/payments/30/close")
                        .header("Authorization", bearer(100L, Role.ADMIN))
                        .contentType("application/json")
                        .content("{\"reason\":\"Décision finale\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("CLOSED"));
    }

    @Test
    void paymentActionWithoutReasonReturns400() throws Exception {
        mockMvc.perform(post("/api/v1/admin/payments/30/close")
                        .header("Authorization", bearer(100L, Role.ADMIN))
                        .contentType("application/json")
                        .content("{\"reason\":\"\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("VALIDATION_ERROR"));
    }

    @Test
    void tenantCannotHandleReport() throws Exception {
        mockMvc.perform(post("/api/v1/admin/reports/20/resolve")
                        .header("Authorization", bearer(1L, Role.TENANT))
                        .contentType("application/json")
                        .content("{\"reason\":\"Fraude confirmée\"}"))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("ACCESS_DENIED"));
    }

    @Test
    void adminGetsAuditPage() throws Exception {
        when(adminService.audit(0, 20)).thenReturn(new AuditLogPageResponse(List.of(), 0, 20, 0, 0));

        mockMvc.perform(get("/api/v1/admin/audit")
                        .header("Authorization", bearer(100L, Role.ADMIN)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content").isArray())
                .andExpect(jsonPath("$.totalElements").value(0));
    }

    @Test
    void adminGetsAllListings() throws Exception {
        when(adminService.listings()).thenReturn(List.of(decision()));

        mockMvc.perform(get("/api/v1/admin/listings")
                        .header("Authorization", bearer(100L, Role.ADMIN)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].id").value(5))
                .andExpect(jsonPath("$[0].status").value("PUBLISHED"));
    }

    private ReportResponse resolvedReport() {
        return new ReportResponse(20L, 5L, 1L, ReportReason.FAKE_LISTING, "détails",
                ReportStatus.RESOLVED, Instant.now());
    }

    private LatePaymentResponse latePaymentResponse(PaymentStatus status) {
        return new LatePaymentResponse(30L, 7L, PaymentType.DEPOSIT, 50000L, status, Instant.now());
    }

    private AdminListingResponse decision() {
        return new AdminListingResponse(5L, "Studio", "Monastir", null, null, 2L, ListingStatus.PUBLISHED);
    }

    private String bearer(Long id, Role role) {
        User user = new User();
        user.setId(id);
        user.setRole(role);
        user.setStatus(UserStatus.ACTIVE);
        when(userRepository.findById(id)).thenReturn(Optional.of(user));
        return "Bearer " + jwtService.generateAccessToken(id, role);
    }
}
