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
    private static final long MAX_RX_BYTES = 10L * 1024 * 1024;
    private static final Set<String> ALLOWED_TYPES = Set.of(
            "image/jpeg", "image/jpg", "image/png", "image/webp", "application/pdf");

    private final PrescriptionRequestRepository prescriptions;
    private final StaffNotificationService staffNotifications;
    private final AppProperties props;

    public PrescriptionController(
            PrescriptionRequestRepository prescriptions,
            StaffNotificationService staffNotifications,
            AppProperties props) {
        this.prescriptions = prescriptions;
        this.staffNotifications = staffNotifications;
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

        if (patientName == null || patientName.isBlank() || patientName.trim().length() > 120) {
            return ResponseEntity.badRequest().body(Map.of("message", "Enter a valid patient name (max 120 chars)."));
        }
        if (phone == null || !phone.trim().matches("^[6-9]\\d{9}$")) {
            return ResponseEntity.badRequest().body(Map.of("message", "Enter a valid 10-digit mobile number."));
        }
        if (pincode == null || !pincode.trim().matches("^\\d{6}$")) {
            return ResponseEntity.badRequest().body(Map.of("message", "Enter a valid 6-digit pincode."));
        }
        if (file == null || file.isEmpty()) {
            return ResponseEntity.badRequest().body(Map.of("message", "Please upload a prescription file (JPG, PNG, WEBP, or PDF)."));
        }
        long maxRx = props.getUpload().getMaxRxBytes();
        if (file.getSize() > maxRx) {
            return ResponseEntity.badRequest().body(Map.of("message", "Prescription file must be " + (maxRx / (1024 * 1024)) + " MB or smaller."));
        }
        String contentType = file.getContentType() != null ? file.getContentType().toLowerCase() : "";
        if (!ALLOWED_TYPES.contains(contentType)) {
            return ResponseEntity.badRequest().body(Map.of("message", "Only JPG, PNG, WEBP, or PDF files are allowed."));
        }

        byte[] data = file.getBytes();
        String verifiedType = detectSafeFileType(data);
        if (verifiedType == null) {
            return ResponseEntity.badRequest().body(Map.of("message", "Invalid file signature. Upload a genuine JPG, PNG, WEBP, or PDF file."));
        }

        String safeFileName = sanitizeFileName(file.getOriginalFilename());

        PrescriptionRequest req = new PrescriptionRequest();
        req.setPatientName(patientName.trim());
        req.setPhone(phone.trim());
        req.setEmail(email != null && !email.isBlank() ? email.trim() : null);
        req.setPincode(pincode.trim());
        req.setFileName(safeFileName);
        req.setContentType(verifiedType);
        req.setFileSize(data.length);
        req.setFileData(data);
        req.setNotes(notes != null ? notes.trim() : null);
        req.setStatus(props.getDefaultRxStatus());

        PrescriptionRequest saved = prescriptions.save(req);
        staffNotifications.notifyRoles(
                Set.of("SUPER_ADMIN", "ADMIN", "PATHOLOGIST"),
                "PRESCRIPTION", "INFO",
                "New Prescription Uploaded (#RX-" + saved.getId() + ")",
                saved.getPatientName() + " uploaded a prescription (" + safeFileName + ") for pincode " + saved.getPincode() + ".",
                "PRESCRIPTION", saved.getId());

        return ResponseEntity.status(HttpStatus.CREATED).body(Map.of(
                "requestId", saved.getId(),
                "status", saved.getStatus(),
                "fileName", saved.getFileName()));
    }

    private static String detectSafeFileType(byte[] b) {
        if (b == null || b.length < 12) return null;
        // PDF: %PDF
        if (b[0] == 0x25 && b[1] == 0x50 && b[2] == 0x44 && b[3] == 0x46) return "application/pdf";
        // JPEG: FF D8 FF
        if ((b[0] & 0xFF) == 0xFF && (b[1] & 0xFF) == 0xD8 && (b[2] & 0xFF) == 0xFF) return "image/jpeg";
        // PNG: 89 50 4E 47 0D 0A 1A 0A
        if ((b[0] & 0xFF) == 0x89 && b[1] == 0x50 && b[2] == 0x4E && b[3] == 0x47) return "image/png";
        // WEBP: RIFF....WEBP
        if (b[0] == 'R' && b[1] == 'I' && b[2] == 'F' && b[3] == 'F'
                && b[8] == 'W' && b[9] == 'E' && b[10] == 'B' && b[11] == 'P') return "image/webp";
        return null;
    }

    static String sanitizeFileName(String raw) {
        if (raw == null || raw.isBlank()) return "prescription";
        String base = raw.replace('\\', '/');
        int slash = base.lastIndexOf('/');
        if (slash >= 0) base = base.substring(slash + 1);
        base = base.replaceAll("[^a-zA-Z0-9._-]", "_");
        if (base.isEmpty() || base.equals(".") || base.equals("..")) return "prescription";
        return base.length() > 150 ? base.substring(base.length() - 150) : base;
    }
}
