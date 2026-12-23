package com.kizuna.util;

import java.util.Set;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Shared validation helpers for full name, email, and password across Auth and Admin User APIs.
 */
public final class UserValidationUtils {

    private static final Pattern EMAIL_REGEX = Pattern.compile(
            "^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)+$"
    );
    private static final Pattern VIETNAMESE_ACCENT = Pattern.compile(
            "[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]",
            Pattern.CASE_INSENSITIVE | Pattern.UNICODE_CASE
    );
    private static final Pattern URL_PATTERN = Pattern.compile("(^|\\s)(https?://|www\\.)", Pattern.CASE_INSENSITIVE);
    private static final Pattern EMAIL_PROVIDER_PATTERN = Pattern.compile(
            "\\b(gmail|yahoo|outlook|hotmail|icloud|protonmail)\\b",
            Pattern.CASE_INSENSITIVE
    );
    private static final Pattern DOMAIN_PATTERN = Pattern.compile(
            "[a-zA-Z0-9_-]+\\.(com|vn|net|org|edu|io|co|gov|info|biz|jp|uk|us|me)\\b",
            Pattern.CASE_INSENSITIVE
    );
    private static final Pattern PHONE_LIKE_PATTERN = Pattern.compile(
            "^\\+?[\\d\\s().-]{6,}$|(?:\\+84|0)\\s*\\d[\\d\\s.\\-()]{5,}"
    );
    private static final Pattern DIGIT_PATTERN = Pattern.compile("\\d");
    private static final Pattern ALLOWED_NAME_CHARS = Pattern.compile("^[\\p{L}\\s'.-]+$");
    private static final Pattern UNICODE_LETTER = Pattern.compile("\\p{L}");
    private static final Pattern EDGE_PUNCTUATION = Pattern.compile("^[.'-]|[.'-]$");
    private static final Pattern REPEAT_PUNCTUATION = Pattern.compile("[.'-]{2,}");

    private static final Set<String> DISPOSABLE_DOMAINS = Set.of(
            "tempmail.com", "temp-mail.org", "10minutemail.com", "mailinator.com",
            "guerrillamail.com", "throwawaymail.com", "fakeinbox.com", "sharklasers.com",
            "yopmail.com", "dispostable.com", "trashmail.com", "getairmail.com",
            "mytemp.email", "tempmailo.com", "generator.email", "fakemailgenerator.com",
            "crazymailing.com", "nada.ltd", "mohmal.com", "burnermail.io", "dropmail.me"
    );

    private UserValidationUtils() {
    }

    /**
     * Validates a user's full name and returns an error message if invalid, or null if valid.
     */
    public static String validateFullName(String rawName) {
        String normalized = rawName == null ? "" : rawName.trim().replaceAll("\\s+", " ");
        if (normalized.isEmpty()) {
            return "Vui lòng nhập họ và tên.";
        }
        if (normalized.length() < 2) {
            return "Họ và tên phải có ít nhất 2 ký tự.";
        }
        if (normalized.length() > 80) {
            return "Họ và tên không được vượt quá 80 ký tự.";
        }
        if (normalized.contains("@")) {
            return "Họ và tên không được là địa chỉ email (không chứa ký tự \"@\").";
        }
        if (URL_PATTERN.matcher(normalized).find()) {
            return "Họ và tên không được chứa đường dẫn trang web.";
        }
        if (EMAIL_PROVIDER_PATTERN.matcher(normalized).find()) {
            return "Họ và tên không được là địa chỉ email hoặc tên nhà cung cấp email.";
        }
        if (DOMAIN_PATTERN.matcher(normalized).find()) {
            return "Họ và tên không được chứa địa chỉ email hoặc tên miền.";
        }
        int digits = countMatches(DIGIT_PATTERN, normalized);
        if (digits >= 7 || PHONE_LIKE_PATTERN.matcher(normalized).find()) {
            return "Họ và tên không được là số điện thoại.";
        }
        if (digits > 0) {
            return "Họ và tên không được chứa chữ số.";
        }
        if (!ALLOWED_NAME_CHARS.matcher(normalized).matches()) {
            return "Họ và tên chỉ được chứa chữ cái và khoảng trắng, không chứa ký tự đặc biệt.";
        }
        if (EDGE_PUNCTUATION.matcher(normalized).find() || REPEAT_PUNCTUATION.matcher(normalized).find()) {
            return "Họ và tên có ký tự dấu câu không hợp lệ.";
        }
        if (countMatches(UNICODE_LETTER, normalized) < 2) {
            return "Họ và tên phải chứa ít nhất 2 chữ cái.";
        }
        return null;
    }

    public static String normalizeFullName(String rawName) {
        return rawName == null ? "" : rawName.trim().replaceAll("\\s+", " ");
    }

    /**
     * Validates an email address and returns an error message if invalid, or null if valid.
     */
    public static String validateEmail(String rawEmail) {
        String clean = rawEmail == null ? "" : rawEmail.trim();
        if (clean.isEmpty()) {
            return "Vui lòng nhập địa chỉ email.";
        }
        if (clean.matches(".*\\s+.*")) {
            return "Địa chỉ email không được chứa khoảng trắng.";
        }
        if (VIETNAMESE_ACCENT.matcher(clean).find()) {
            return "Địa chỉ email không được chứa ký tự tiếng Việt có dấu.";
        }
        if (!EMAIL_REGEX.matcher(clean).matches()) {
            return "Định dạng email không hợp lệ (Ví dụ hợp lệ: name@gmail.com).";
        }
        String[] parts = clean.split("@");
        if (parts.length != 2) {
            return "Địa chỉ email chỉ được chứa duy nhất 1 ký tự \"@\".";
        }
        String domain = parts[1].toLowerCase();
        String[] domainParts = domain.split("\\.");
        if (domainParts.length < 2 || domainParts[domainParts.length - 1].length() < 2) {
            return "Đuôi tên miền email không hợp lệ.";
        }
        if (DISPOSABLE_DOMAINS.contains(domain)) {
            return "Vui lòng sử dụng địa chỉ email thực tế (như @gmail.com, @outlook.com...).";
        }
        return null;
    }

    /**
     * Validates a registration password according to KIZUNA security policy.
     */
    public static String validateStrongPassword(String password) {
        String pwd = password == null ? "" : password;
        if (pwd.length() < 8
                || !pwd.matches(".*[A-Z].*")
                || !pwd.matches(".*[a-z].*")
                || !pwd.matches(".*[0-9].*")
                || !pwd.matches(".*[!@#$%^&*()_+\\-=\\[\\]{};':\"\\\\|,.<>/?~`].*")) {
            return "Mật khẩu phải có ít nhất 8 ký tự, gồm chữ hoa, chữ thường, chữ số và ký tự đặc biệt.";
        }
        return null;
    }

    private static int countMatches(Pattern pattern, String input) {
        Matcher matcher = pattern.matcher(input);
        int count = 0;
        while (matcher.find()) {
            count++;
        }
        return count;
    }
}
