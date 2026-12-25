package com.aarogyam.web;

import com.aarogyam.model.MessageTemplate;
import com.aarogyam.repo.MessageTemplateRepository;
import java.time.Year;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.Optional;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import org.springframework.stereotype.Service;

/**
 * Loads and safely renders DB-backed Email / SMS / WhatsApp templates from admin.message_template.
 * Supports {{logoHtml}} (hosted PNG/JPG logo from app.mail.logo-url or Gmail-safe monogram badge fallback)
 * while strictly HTML-escaping all user-supplied values.
 */
@Service
public class MessageTemplateService {
    private static final Pattern PLACEHOLDER_RE = Pattern.compile("\\{\\{\\s*([a-zA-Z0-9_]+)\\s*\\}\\}");

    public record RenderedMessage(String subject, String body, boolean fromDb) {}

    private final MessageTemplateRepository repo;
    private final AppProperties props;

    public MessageTemplateService(MessageTemplateRepository repo, AppProperties props) {
        this.repo = repo;
        this.props = props;
    }

    public Optional<MessageTemplate> findActive(String templateCode) {
        if (templateCode == null || templateCode.isBlank()) return Optional.empty();
        return repo.findByTemplateCodeIgnoreCaseAndActiveTrue(templateCode.trim());
    }

    public RenderedMessage render(
            String templateCode,
            Map<String, String> vars,
            boolean escapeHtmlBody,
            String fallbackSubject,
            String fallbackBody) {
        Map<String, String> merged = enrichDefaults(vars);
        var opt = findActive(templateCode);
        if (opt.isEmpty()) {
            return new RenderedMessage(
                    applyVars(fallbackSubject, merged, false),
                    applyVars(fallbackBody, merged, escapeHtmlBody),
                    false);
        }
        MessageTemplate tpl = opt.get();
        String subj = tpl.getSubject() != null && !tpl.getSubject().isBlank()
                ? applyVars(tpl.getSubject(), merged, false)
                : applyVars(fallbackSubject, merged, false);
        String body = applyVars(tpl.getBodyTemplate(), merged, escapeHtmlBody);
        return new RenderedMessage(subj, body, true);
    }

    public String applyVars(String template, Map<String, String> vars, boolean escapeHtml) {
        if (template == null || template.isEmpty()) return "";
        Map<String, String> merged = enrichDefaults(vars);
        Matcher m = PLACEHOLDER_RE.matcher(template);
        StringBuilder sb = new StringBuilder();
        while (m.find()) {
            String key = m.group(1);
            String raw = merged.getOrDefault(key, "");
            String val = raw != null ? raw : "";
            if (escapeHtml && !"logoHtml".equals(key)) {
                val = escapeHtml(val);
                if ("message".equals(key)) {
                    val = val.replace("\n", "<br/>");
                }
            }
            m.appendReplacement(sb, Matcher.quoteReplacement(val));
        }
        m.appendTail(sb);
        String out = sb.toString();
        return escapeHtml ? out : out.replace("\\n", "\n");
    }

    private Map<String, String> enrichDefaults(Map<String, String> vars) {
        Map<String, String> merged = new LinkedHashMap<>();
        if (vars != null) merged.putAll(vars);
        String brand = merged.getOrDefault("brand", "");
        if (brand == null || brand.isBlank()) {
            String fn = props.getMail().getFromName();
            brand = fn != null && !fn.isBlank() ? fn.trim() : "Aarogyam Diagnostic Centre";
            merged.put("brand", brand);
        }
        merged.putIfAbsent("year", String.valueOf(Year.now().getValue()));
        String logoUrl = props.getMail().getLogoUrl() != null ? props.getMail().getLogoUrl().trim() : "";
        merged.putIfAbsent("logoUrl", isSafeHttpUrl(logoUrl) ? logoUrl : "");
        merged.put("logoHtml", buildLogoHtml(merged.get("brand"), merged.get("logoUrl")));
        return merged;
    }

    /** Generates either a crisp <img> logo (when APP_MAIL_LOGO_URL is set) or a Gmail-safe HTML badge. */
    public static String buildLogoHtml(String brand, String logoUrl) {
        String safeBrand = escapeHtml(brand != null && !brand.isBlank() ? brand : "Aarogyam Diagnostic Centre");
        if (isSafeHttpUrl(logoUrl)) {
            return "<img src=\"" + escapeHtml(logoUrl) + "\" alt=\"" + safeBrand
                    + "\" height=\"40\" style=\"display:inline-block;height:40px;max-width:190px;object-fit:contain;border-radius:6px;background:#FFFFFF;padding:4px 8px;border:0;\" />";
        }
        return "<table role=\"presentation\" cellspacing=\"0\" cellpadding=\"0\" style=\"border-collapse:collapse;display:inline-table;\">"
                + "<tr><td style=\"background:#FFFFFF;border:2px solid #E53935;border-radius:8px;padding:5px 11px;line-height:1.15;\">"
                + "<div style=\"font-size:15px;font-weight:900;color:#2B248C;letter-spacing:0.6px;font-family:Arial,sans-serif;\">AAROGYAM</div>"
                + "<div style=\"font-size:8px;font-weight:800;color:#E53935;letter-spacing:1.3px;text-transform:uppercase;font-family:Arial,sans-serif;\">DIAGNOSTIC CENTRE</div>"
                + "</td></tr></table>";
    }

    private static boolean isSafeHttpUrl(String url) {
        if (url == null || url.isBlank()) return false;
        String lower = url.trim().toLowerCase();
        return lower.startsWith("https://") || lower.startsWith("http://");
    }

    public static String escapeHtml(String s) {
        return s.replace("&", "&amp;")
                .replace("<", "&lt;")
                .replace(">", "&gt;")
                .replace("\"", "&quot;")
                .replace("'", "&#39;");
    }
}
