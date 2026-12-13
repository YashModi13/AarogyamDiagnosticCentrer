package com.aarogyam.web;

import com.aarogyam.model.Inquiry;
import com.aarogyam.repo.InquiryRepository;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/inquiries")
public class InquiryController {
    public record InquiryRequest(
            @NotBlank @Size(max = 120) String name,
            @NotBlank @Pattern(regexp = "^[6-9]\\d{9}$", message = "Enter a valid 10-digit mobile number") String phone,
            @Email String email,
            @Size(max = 100) String city,
            @Size(max = 30) String inquiryType,
            @Size(max = 1000) String message) {}

    private final InquiryRepository inquiries;
    private final AppProperties props;

    public InquiryController(InquiryRepository inquiries, AppProperties props) {
        this.inquiries = inquiries;
        this.props = props;
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public Map<String, Object> create(@Valid @RequestBody InquiryRequest r) {
        Inquiry i = new Inquiry();
        i.setName(r.name().trim());
        i.setPhone(r.phone().trim());
        i.setEmail(r.email() != null && !r.email().isBlank() ? r.email().trim() : null);
        i.setCity(r.city() != null ? r.city().trim() : null);
        i.setInquiryType(r.inquiryType() != null && !r.inquiryType().isBlank() ? r.inquiryType() : "CONTACT");
        i.setMessage(r.message() != null ? r.message().trim() : null);
        i.setStatus(props.getDefaultInquiryStatus());
        Inquiry saved = inquiries.save(i);
        return Map.of("inquiryId", saved.getId(), "status", saved.getStatus());
    }
}
