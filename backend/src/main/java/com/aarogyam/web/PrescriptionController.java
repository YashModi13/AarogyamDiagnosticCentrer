package com.aarogyam.web;

import com.aarogyam.model.PrescriptionRequest;
import com.aarogyam.repo.PrescriptionRequestRepository;
import java.io.IOException;
import java.util.Map;
import java.util.Set;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

@RestController
@RequestMapping("/api/prescriptions")
public class PrescriptionController {
    private static final Set<String> ALLOWED_TYPES = Set.of(
            "image/jpeg", "image/jpg", "image/png", "image/webp", "application/pdf");

    private final PrescriptionRequestRepository prescriptions;
    private final AppProperties props;

    public PrescriptionController(PrescriptionRequestRepository prescriptions, AppProperties props) {
        this.prescriptions = prescriptions;
        this.props = props;
    }

    @PostMapping
    public ResponseEntity<Map<String, Object>> upload(
            @RequestParam("file") MultipartFile file,
            @RequestParam("patientName") String patientName,
            @RequestParam("phone") String phone,
            @RequestParam(value = "email", required = false) String email,
            @RequestParam("pincode") String pincode,
            @RequestParam(value = "notes", required = false) String notes) throws IOException {

        if (patientName == null || patientName.isBlank()) {
            return ResponseEntity.badRequest().body(Map.of("message", "Patient name is required."));
        }
        if (phone == null || !phone.trim().matches("^[6-9]\\d{9}$")) {
            return ResponseEntity.badRequest().body(Map.of("message", "Enter a valid 10-digit mobile number."));
        }
        if (pincode == null || !pincode.trim().matches("^\\d{6}$")) {
            return ResponseEntity.badRequest().body(Map.of("message", "Enter a valid 6-digit pincode."));
        }
        if (file == null || file.isEmpty()) {
            return ResponseEntity.badRequest().body(Map.of("message", "Please upload a prescription file (JPG, PNG, or PDF)."));
        }
        String contentType = file.getContentType() != null ? file.getContentType().toLowerCase() : "";
        if (!ALLOWED_TYPES.contains(contentType)) {
            return ResponseEntity.badRequest().body(Map.of("message", "Only JPG, PNG, WEBP, or PDF files are allowed."));
        }

        PrescriptionRequest req = new PrescriptionRequest();
        req.setPatientName(patientName.trim());
        req.setPhone(phone.trim());
        req.setEmail(email != null && !email.isBlank() ? email.trim() : null);
        req.setPincode(pincode.trim());
        req.setFileName(file.getOriginalFilename() != null ? file.getOriginalFilename() : "prescription");
        req.setContentType(contentType);
        req.setFileSize(file.getSize());
        req.setFileData(file.getBytes());
        req.setNotes(notes != null ? notes.trim() : null);
        req.setStatus(props.getDefaultRxStatus());

        PrescriptionRequest saved = prescriptions.save(req);
        return ResponseEntity.status(HttpStatus.CREATED).body(Map.of(
                "requestId", saved.getId(),
                "status", saved.getStatus(),
                "fileName", saved.getFileName()));
    }
}
