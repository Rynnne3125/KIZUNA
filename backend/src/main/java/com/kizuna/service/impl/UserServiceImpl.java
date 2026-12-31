package com.kizuna.service.impl;

import com.google.firebase.FirebaseApp;
import com.google.firebase.auth.FirebaseAuth;
import com.google.firebase.auth.FirebaseToken;
import com.kizuna.dto.request.LoginRequest;
import com.kizuna.dto.request.RegisterRequest;
import com.kizuna.dto.response.LoginResponse;
import com.kizuna.dto.response.UserResponse;
import com.kizuna.model.User;
import com.kizuna.repository.SystemSettingsRepository;
import com.kizuna.repository.UserFirestoreRepository;
import com.kizuna.repository.UserRepository;
import com.kizuna.security.JwtTokenProvider;
import com.kizuna.security.UserPrincipal;
import com.kizuna.service.UserService;
import com.kizuna.util.UserValidationUtils;
import jakarta.annotation.PostConstruct;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.Instant;
import java.util.Base64;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;

@Service
public class UserServiceImpl implements UserService {

    private static final Logger logger = LoggerFactory.getLogger(UserServiceImpl.class);
    private static final String FRONTEND_PASSWORD_SALT = "kizuna_salt_sec_2026";
    private static final Set<String> ADMIN_EMAILS = Set.of(
            "banhbeothuy10@gmail.com",
            "phongtt.23it@vku.udn.vn",
            "admin@kizuna.com"
    );

    private final UserRepository userRepository;
    private final UserFirestoreRepository userFirestoreRepository;
    private final SystemSettingsRepository systemSettingsRepository;
    private final PasswordEncoder passwordEncoder;
    private final AuthenticationManager authenticationManager;
    private final JwtTokenProvider tokenProvider;

    @Value("${kizuna.security.seed-demo-users:true}")
    private boolean seedDemoUsers;

    public UserServiceImpl(UserRepository userRepository,
                           UserFirestoreRepository userFirestoreRepository,
                           SystemSettingsRepository systemSettingsRepository,
                           PasswordEncoder passwordEncoder,
                           AuthenticationManager authenticationManager,
                           JwtTokenProvider tokenProvider) {
        this.userRepository = userRepository;
        this.userFirestoreRepository = userFirestoreRepository;
        this.systemSettingsRepository = systemSettingsRepository;
        this.passwordEncoder = passwordEncoder;
        this.authenticationManager = authenticationManager;
        this.tokenProvider = tokenProvider;
    }

    @PostConstruct
    @Override
    public void initDefaultUsers() {
        if (!seedDemoUsers) {
            logger.info("Demo user seeding is disabled (kizuna.security.seed-demo-users=false).");
            return;
        }
        if (!userRepository.existsByUsername("admin")) {
            User admin = new User(
                    "1",
                    "admin",
                    passwordEncoder.encode("admin123"),
                    "Kizuna System Admin",
                    "admin@kizuna.com",
                    "ROLE_ADMIN",
                    true
            );
            userRepository.save(admin);
            logger.info("Initialized default ADMIN account: username='admin'");
        }

        if (!userRepository.existsByUsername("banhbeothuy10")) {
            User admin = new User(
                    "usr_admin_banhbeothuy10",
                    "banhbeothuy10",
                    passwordEncoder.encode("admin123"),
                    "Thúy Trần (Admin)",
                    "banhbeothuy10@gmail.com",
                    "ROLE_ADMIN",
                    true
            );
            userRepository.save(admin);
        }

        if (!userRepository.existsByUsername("phongtt")) {
            User admin = new User(
                    "usr_admin_phongtt",
                    "phongtt",
                    passwordEncoder.encode("admin123"),
                    "Trần Thanh Phong (Admin)",
                    "phongtt.23it@vku.udn.vn",
                    "ROLE_ADMIN",
                    true
            );
            userRepository.save(admin);
        }

        if (!userRepository.existsByUsername("user")) {
            User user = new User(
                    "2",
                    "user",
                    passwordEncoder.encode("user123"),
                    "Kizuna Standard User",
                    "user@kizuna.com",
                    "ROLE_USER",
                    true
            );
            userRepository.save(user);
        }
    }

    @Override
    public LoginResponse login(LoginRequest loginRequest) {
        try {
            Authentication authentication = authenticationManager.authenticate(
                    new UsernamePasswordAuthenticationToken(
                            loginRequest.getUsername(),
                            loginRequest.getPassword()
                    )
            );

            UserPrincipal principal = (UserPrincipal) authentication.getPrincipal();
            String token = tokenProvider.generateToken(principal.getUsername(), principal.getRole());
            String customToken = createFirebaseCustomTokenIfAvailable(principal.getId(), principal.getRole());

            LoginResponse response = new LoginResponse(
                    token,
                    principal.getUsername(),
                    principal.getRole(),
                    tokenProvider.getExpirationMs(),
                    customToken
            );
            response.setUserId(principal.getId());
            User memUser = userRepository.findByUsernameOrEmail(principal.getUsername()).orElse(null);
            String lookupEmail = memUser != null && memUser.getEmail() != null ? memUser.getEmail() : loginRequest.getUsername();
            if (memUser != null && memUser.getFullName() != null) {
                response.setFullName(memUser.getFullName());
            }
            if (memUser != null && memUser.getEmail() != null) {
                response.setEmail(memUser.getEmail());
            }
            User fsCheck = resolveCanonicalUserByEmail(lookupEmail);
            response.setPlacementCompleted(fsCheck != null
                    ? isPlacementDoneAcrossEmail(lookupEmail, fsCheck)
                    : (userFirestoreRepository != null && userFirestoreRepository.hasPlacementRecord(principal.getId())));
            return response;
        } catch (BadCredentialsException | UsernameNotFoundException e) {
            // Fallback: verify against Firestore users collection (supports SHA-256 salted frontend passwords)
            User fsUser = userFirestoreRepository != null
                    ? userFirestoreRepository.findByEmailOrUsername(loginRequest.getUsername())
                    : null;
            if (fsUser != null && !fsUser.isDeleted() && fsUser.isEnabled()) {
                if (fsUser.getPassword() == null || fsUser.getPassword().isBlank()) {
                    throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "USE_GOOGLE_AUTH");
                }
                if (verifyFirestorePassword(loginRequest.getPassword(), fsUser.getPassword())) {
                    String normalizedRole = normalizeRole(fsUser.getRole(), fsUser.getEmail());
                    fsUser.setRole(normalizedRole);
                    if (fsUser.getUsername() == null || fsUser.getUsername().isBlank()) {
                        String em = fsUser.getEmail() != null ? fsUser.getEmail() : loginRequest.getUsername();
                        fsUser.setUsername(em.contains("@") ? em.substring(0, em.indexOf('@')) : em);
                    }
                    // Cache encoded password in memory repository so JwtAuthenticationFilter can load UserDetails
                    User cached = new User(
                            fsUser.getId(),
                            fsUser.getUsername(),
                            passwordEncoder.encode(loginRequest.getPassword()),
                            fsUser.getFullName(),
                            fsUser.getEmail(),
                            normalizedRole,
                            fsUser.isEnabled()
                    );
                    userRepository.save(cached);
                    String token = tokenProvider.generateToken(cached.getUsername(), cached.getRole());
                    String customToken = createFirebaseCustomTokenIfAvailable(cached.getId(), cached.getRole());
                    LoginResponse response = new LoginResponse(token, cached.getUsername(), cached.getRole(), tokenProvider.getExpirationMs(), customToken);
                    response.setUserId(cached.getId());
                    response.setFullName(cached.getFullName());
                    response.setEmail(cached.getEmail());
                    response.setPlacementCompleted(isPlacementDoneAcrossEmail(fsUser.getEmail(), fsUser));
                    return response;
                }
            }
            throw new BadCredentialsException("Invalid username or password");
        }
    }

    @Override
    public boolean isEmailRegistered(String email) {
        if (email == null || email.isBlank()) {
            return false;
        }
        String clean = email.trim().toLowerCase();
        if (ADMIN_EMAILS.contains(clean)) {
            return true;
        }
        var localExisting = userRepository.findByEmail(clean);
        if (localExisting.isPresent() && !localExisting.get().isDeleted()) {
            return true;
        }
        if (userFirestoreRepository != null) {
            try {
                User fsExisting = userFirestoreRepository.findByEmail(clean);
                if (fsExisting != null && !fsExisting.isDeleted()) {
                    return true;
                }
            } catch (Exception ignored) {
            }
        }
        if (!FirebaseApp.getApps().isEmpty()) {
            try {
                FirebaseAuth.getInstance().getUserByEmail(clean);
                return true;
            } catch (Exception ignored) {
            }
        }
        return false;
    }

    @Override
    public Map<String, Object> getEmailAuthHint(String email) {
        String clean = email == null ? "" : email.trim().toLowerCase();
        if (clean.isEmpty() || !clean.contains("@")) {
            return Map.of("exists", false, "hasPassword", false, "usesGoogle", false);
        }
        if (userFirestoreRepository != null) {
            try {
                User fsUser = userFirestoreRepository.findByEmail(clean);
                if (fsUser != null && !fsUser.isDeleted() && fsUser.isEnabled()) {
                    boolean hasPassword = fsUser.getPassword() != null && !fsUser.getPassword().isBlank();
                    String provider = fsUser.getAuthProvider() == null ? "" : fsUser.getAuthProvider().toLowerCase();
                    boolean usesGoogle = !hasPassword || provider.contains("google");
                    return Map.of("exists", true, "hasPassword", hasPassword, "usesGoogle", usesGoogle);
                }
            } catch (Exception ignored) {
            }
        }
        boolean inMemory = userRepository.findByEmail(clean).filter(u -> !u.isDeleted()).isPresent();
        return Map.of("exists", inMemory, "hasPassword", inMemory, "usesGoogle", false);
    }

    @Override
    public LoginResponse register(RegisterRequest registerRequest) {
        if (systemSettingsRepository != null && !systemSettingsRepository.getSettings().isAllowNewRegistrations()) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "Hệ thống hiện đang tạm đóng cổng đăng ký tài khoản mới. Vui lòng quay lại sau."
            );
        }

        String fullNameErr = UserValidationUtils.validateFullName(registerRequest.getFullName());
        if (fullNameErr != null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, fullNameErr);
        }

        String emailErr = UserValidationUtils.validateEmail(registerRequest.getEmail());
        if (emailErr != null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, emailErr);
        }

        String passwordErr = UserValidationUtils.validateStrongPassword(registerRequest.getPassword());
        if (passwordErr != null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, passwordErr);
        }

        String cleanEmail = registerRequest.getEmail().trim().toLowerCase();
        String normalizedName = UserValidationUtils.normalizeFullName(registerRequest.getFullName());
        String rawPassword = registerRequest.getPassword().trim();

        if (isEmailRegistered(cleanEmail)) {
            if (userFirestoreRepository != null) {
                try {
                    User fsExisting = userFirestoreRepository.findByEmail(cleanEmail);
                    if (fsExisting != null && !fsExisting.isDeleted()
                            && (fsExisting.getPassword() == null || fsExisting.getPassword().isBlank())) {
                        throw new ResponseStatusException(HttpStatus.CONFLICT, "USE_GOOGLE_AUTH");
                    }
                } catch (ResponseStatusException rse) {
                    throw rse;
                } catch (Exception ignored) {
                }
            }
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Địa chỉ email này đã được đăng ký. Vui lòng đăng nhập hoặc sử dụng email khác."
            );
        }

        String baseUsername = cleanEmail.substring(0, cleanEmail.indexOf('@'));
        String username = userRepository.existsByUsername(baseUsername)
                ? baseUsername + "_" + UUID.randomUUID().toString().substring(0, 4)
                : baseUsername;
        String userId = "usr_" + Long.toString(System.currentTimeMillis(), 36) + "_" + UUID.randomUUID().toString().substring(0, 4);
        String nowIso = Instant.now().toString();
        String avatarUrl = "https://api.dicebear.com/7.x/avataaars/svg?seed=" + username;

        // Firestore copy uses frontend-compatible salted SHA-256 hash (supported by both backend and offline/client login)
        User fsUser = new User(
                userId,
                username,
                sha256Hex(rawPassword + FRONTEND_PASSWORD_SALT),
                normalizedName,
                cleanEmail,
                "ROLE_USER",
                true
        );
        fsUser.setLevel("Tân binh");
        fsUser.setPlacementCompleted(false);
        fsUser.setPlacementVerified(false);
        fsUser.setAuthProvider("backend_email");
        fsUser.setAvatarUrl(avatarUrl);
        fsUser.setDeleted(false);
        fsUser.setCreatedAt(nowIso);
        fsUser.setUpdatedAt(nowIso);

        if (userFirestoreRepository != null) {
            try {
                userFirestoreRepository.saveUser(fsUser);
            } catch (Exception e) {
                logger.debug("Firestore save skipped during registration (non-fatal): {}", e.getMessage());
            }
        }

        // In-memory Spring Security user uses BCrypt
        User memoryUser = new User(
                userId,
                username,
                passwordEncoder.encode(rawPassword),
                normalizedName,
                cleanEmail,
                "ROLE_USER",
                true
        );
        memoryUser.setLevel("Tân binh");
        memoryUser.setPlacementCompleted(false);
        memoryUser.setPlacementVerified(false);
        memoryUser.setAuthProvider("backend_email");
        memoryUser.setAvatarUrl(avatarUrl);
        memoryUser.setDeleted(false);
        memoryUser.setCreatedAt(nowIso);
        memoryUser.setUpdatedAt(nowIso);
        userRepository.save(memoryUser);

        String token = tokenProvider.generateToken(memoryUser.getUsername(), memoryUser.getRole());
        String customToken = createFirebaseCustomTokenIfAvailable(memoryUser.getId(), memoryUser.getRole());

        LoginResponse response = new LoginResponse(token, memoryUser.getUsername(), memoryUser.getRole(), tokenProvider.getExpirationMs(), customToken);
        response.setUserId(memoryUser.getId());
        response.setFullName(memoryUser.getFullName());
        response.setEmail(memoryUser.getEmail());
        response.setPlacementCompleted(false);
        return response;
    }

    @Override
    public LoginResponse exchangeFirebaseIdToken(String idToken) {
        if (idToken == null || idToken.isBlank()) {
            throw new BadCredentialsException("Firebase ID token is required");
        }

        String email = null;
        String uid = null;
        String fullName = null;

        if (!FirebaseApp.getApps().isEmpty()) {
            try {
                FirebaseToken decoded = FirebaseAuth.getInstance().verifyIdToken(idToken.trim());
                email = decoded.getEmail() != null ? decoded.getEmail().trim().toLowerCase() : null;
                uid = decoded.getUid();
                fullName = decoded.getName();
            } catch (Exception e) {
                throw new BadCredentialsException("Invalid Firebase ID token");
            }
        } else {
            // Dev-only fallback when Firebase Admin SDK service account is not configured
            try {
                String[] parts = idToken.trim().split("\\.");
                if (parts.length >= 2) {
                    byte[] decodedBytes = Base64.getUrlDecoder().decode(parts[1]);
                    String payloadJson = new String(decodedBytes, StandardCharsets.UTF_8);
                    ObjectMapper mapper = new ObjectMapper();
                    JsonNode node = mapper.readTree(payloadJson);
                    if (node.has("email")) {
                        email = node.get("email").asText().trim().toLowerCase();
                    }
                    if (node.has("sub")) {
                        uid = node.get("sub").asText();
                    } else if (node.has("user_id")) {
                        uid = node.get("user_id").asText();
                    }
                    if (node.has("name")) {
                        fullName = node.get("name").asText();
                    }
                }
            } catch (Exception ex) {
                logger.warn("Failed to parse JWT payload fallback: {}", ex.getMessage());
            }
        }

        if ((email == null || email.isBlank()) && uid != null && !uid.isBlank()) {
            // Custom-token sessions for legacy accounts may omit the email claim; resolve via canonical UID.
            User byUid = userRepository.findById(uid).orElse(null);
            if (byUid == null && userFirestoreRepository != null) {
                try {
                    byUid = userFirestoreRepository.getUserById(uid);
                } catch (Exception ignored) {
                }
            }
            if (byUid != null && (byUid.isDeleted() || !byUid.isEnabled())) {
                throw new BadCredentialsException("Account is disabled or deleted");
            }
            if (byUid != null && byUid.getEmail() != null && !byUid.getEmail().isBlank()) {
                email = byUid.getEmail().trim().toLowerCase();
                if (fullName == null || fullName.isBlank()) {
                    fullName = byUid.getFullName();
                }
            }
        }

        if (email == null || email.isBlank()) {
            throw new BadCredentialsException("Firebase token does not contain a valid email");
        }

        User fsUser = resolveCanonicalUserByEmail(email);
        if (fsUser != null && (fsUser.isDeleted() || !fsUser.isEnabled())) {
            throw new BadCredentialsException("Account is disabled or deleted");
        }

        boolean isBootstrapAdmin = ADMIN_EMAILS.contains(email);
        boolean existingLocal = userRepository.findByEmail(email).filter(u -> !u.isDeleted()).isPresent();
        if (fsUser == null && !existingLocal && !isBootstrapAdmin
                && systemSettingsRepository != null
                && !systemSettingsRepository.getSettings().isAllowNewRegistrations()) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "Hệ thống hiện đang tạm đóng cổng đăng ký tài khoản mới. Chỉ tài khoản đã tồn tại mới có thể đăng nhập."
            );
        }

        String role = normalizeRole(fsUser != null ? fsUser.getRole() : null, email);
        if ("ROLE_ADMIN".equals(role) && uid != null && !uid.isBlank() && !FirebaseApp.getApps().isEmpty()) {
            try {
                FirebaseAuth.getInstance().setCustomUserClaims(uid, java.util.Map.of("role", "ROLE_ADMIN"));
            } catch (Exception ignored) {
            }
        }
        String username = (fsUser != null && fsUser.getUsername() != null && !fsUser.getUsername().isBlank())
                ? fsUser.getUsername()
                : email.substring(0, email.indexOf('@'));
        String finalUid = uid != null ? uid : ("g_" + Math.abs(email.hashCode()));
        String finalFullName = (fullName != null && !fullName.isBlank()) ? fullName : (fsUser != null && fsUser.getFullName() != null ? fsUser.getFullName() : username);
        String canonicalUid = (fsUser != null && fsUser.getId() != null && !fsUser.getId().isBlank())
                ? fsUser.getId()
                : finalUid;
        final String finalEmail = email;

        User cached = userRepository.findByUsernameOrEmail(finalEmail).orElseGet(() -> new User(
                canonicalUid,
                username,
                passwordEncoder.encode("firebase_oauth_" + canonicalUid),
                finalFullName,
                finalEmail,
                role,
                true
        ));
        cached.setRole(role);
        cached.setFullName(finalFullName);
        cached.setEmail(finalEmail);
        userRepository.save(cached);

        String token = tokenProvider.generateToken(cached.getUsername(), cached.getRole());
        String customToken = (fsUser != null && !canonicalUid.equals(uid))
                ? createFirebaseCustomTokenIfAvailable(canonicalUid, role)
                : null;
        boolean placementDone = fsUser != null
                ? isPlacementDoneAcrossEmail(email, fsUser)
                : (userFirestoreRepository != null && userFirestoreRepository.hasPlacementRecord(canonicalUid));
        LoginResponse response = new LoginResponse(token, cached.getUsername(), cached.getRole(), tokenProvider.getExpirationMs(), customToken);
        response.setUserId(canonicalUid);
        response.setFullName(cached.getFullName());
        response.setEmail(cached.getEmail());
        response.setPlacementCompleted(placementDone);
        return response;
    }

    private User resolveCanonicalUserByEmail(String email) {
        if (userFirestoreRepository == null || email == null || email.isBlank()) return null;
        var matches = userFirestoreRepository.findAllByEmail(email);
        if (matches.isEmpty()) {
            return userFirestoreRepository.findByEmailOrUsername(email);
        }
        User best = null;
        int bestScore = -1;
        for (User candidate : matches) {
            if (candidate.isDeleted()) continue;
            int score = 0;
            if (isPlacementDone(candidate)) score += 10;
            if (candidate.getTotalXp() > 0 || candidate.getActivePoints() > 0) score += 4;
            if (candidate.getPassword() != null && !candidate.getPassword().isBlank()) score += 2;
            if (best == null || score > bestScore) {
                best = candidate;
                bestScore = score;
            }
        }
        return best != null ? best : matches.get(0);
    }

    private boolean isPlacementDone(User user) {
        if (user == null) return false;
        if (Boolean.TRUE.equals(user.getPlacementCompleted())) return true;
        if (Boolean.TRUE.equals(user.getPlacementVerified())) return true;
        if (user.getPlacementMethod() != null && !user.getPlacementMethod().isBlank()) return true;
        if (user.getPlacementDetails() != null && !user.getPlacementDetails().isEmpty()) return true;
        return userFirestoreRepository != null && userFirestoreRepository.hasPlacementRecord(user.getId());
    }

    private boolean isPlacementDoneAcrossEmail(String email, User primary) {
        if (isPlacementDone(primary)) return true;
        if (userFirestoreRepository == null || email == null || email.isBlank()) return false;
        for (User candidate : userFirestoreRepository.findAllByEmail(email)) {
            if (!candidate.isDeleted() && isPlacementDone(candidate)) return true;
        }
        return false;
    }

    private String createFirebaseCustomTokenIfAvailable(String uid, String role) {
        if (uid == null || uid.isBlank() || FirebaseApp.getApps().isEmpty()) {
            return null;
        }
        try {
            return FirebaseAuth.getInstance().createCustomToken(uid, java.util.Map.of("role", role));
        } catch (Exception e) {
            logger.debug("Could not create Firebase custom token for uid {}: {}", uid, e.getMessage());
            return null;
        }
    }

    private boolean verifyFirestorePassword(String rawPassword, String storedPassword) {
        if (rawPassword == null || storedPassword == null || storedPassword.isBlank()) return false;
        if (storedPassword.startsWith("$2a$") || storedPassword.startsWith("$2b$") || storedPassword.startsWith("$2y$")) {
            return passwordEncoder.matches(rawPassword, storedPassword);
        }
        String saltedSha256 = sha256Hex(rawPassword + FRONTEND_PASSWORD_SALT);
        return storedPassword.equalsIgnoreCase(saltedSha256) || storedPassword.equals(rawPassword);
    }

    private static String sha256Hex(String value) {
        try {
            MessageDigest md = MessageDigest.getInstance("SHA-256");
            byte[] hash = md.digest(value.getBytes(StandardCharsets.UTF_8));
            StringBuilder sb = new StringBuilder();
            for (byte b : hash) {
                sb.append(String.format("%02x", b));
            }
            return sb.toString();
        } catch (Exception e) {
            return "";
        }
    }

    private static String normalizeRole(String rawRole, String email) {
        if (email != null && ADMIN_EMAILS.contains(email.trim().toLowerCase())) {
            return "ROLE_ADMIN";
        }
        if (rawRole != null && rawRole.toLowerCase().contains("admin")) {
            return "ROLE_ADMIN";
        }
        return "ROLE_USER";
    }

    @Override
    public UserResponse getCurrentUser(String username) {
        User user = userRepository.findByUsernameOrEmail(username)
                .orElseThrow(() -> new UsernameNotFoundException("User not found with username: " + username));

        return new UserResponse(
                user.getId(),
                user.getUsername(),
                user.getFullName(),
                user.getEmail(),
                user.getRole()
        );
    }

    @Override
    public User findByUsername(String username) {
        return userRepository.findByUsernameOrEmail(username)
                .orElseThrow(() -> new UsernameNotFoundException("User not found with username: " + username));
    }
}
