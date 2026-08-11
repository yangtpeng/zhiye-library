package com.comp3111.library.controller;

import com.comp3111.library.dto.RegistrationRequest;
import com.comp3111.library.dto.RegistrationResponse;
import com.comp3111.library.dto.LoginRequest;
import com.comp3111.library.dto.LoginResponse;
import com.comp3111.library.dto.AuthorProfileUpdateRequest;
import com.comp3111.library.model.User;
import com.comp3111.library.repository.UserRepository;
import com.comp3111.library.security.JwtService;
import com.comp3111.library.security.LibraryPrincipal;
import com.comp3111.library.security.OwnershipGuard;
import com.comp3111.library.util.PasswordValidator;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import javax.validation.Valid;
import java.io.IOException;
import java.time.LocalDateTime;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;

@RestController
@RequestMapping("/api/auth")
public class AuthController {

    private static final Set<String> ALLOWED_ROLES = Set.of("STUDENT", "STAFF", "AUTHOR", "LIBRARIAN");

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private JwtService jwtService;

    @Autowired
    private OwnershipGuard ownershipGuard;

    private final BCryptPasswordEncoder passwordEncoder = new BCryptPasswordEncoder();

    @PostMapping("/register")
    public ResponseEntity<RegistrationResponse> register(@Valid @RequestBody RegistrationRequest request) {
        if (userRepository.findByUsername(request.getUsername()).isPresent()) {
            return ResponseEntity.badRequest().body(new RegistrationResponse(false, "Username already exists", null, null));
        }

        PasswordValidator.PasswordValidationResult passwordValidation = PasswordValidator.validate(request.getPassword());
        if (!passwordValidation.isValid()) {
            return ResponseEntity.badRequest().body(new RegistrationResponse(false, passwordValidation.getMessage(), null, null));
        }

        if (request.getEmail() != null && !request.getEmail().isEmpty() &&
                userRepository.findByEmail(request.getEmail()).isPresent()) {
            return ResponseEntity.badRequest().body(new RegistrationResponse(false, "Email already exists", null, null));
        }

        String role = normalizeRole(request.getRole());

        User newUser = new User();
        newUser.setUsername(request.getUsername());
        newUser.setEmail(request.getEmail() != null && !request.getEmail().isEmpty()
                ? request.getEmail() : request.getUsername() + "@library.local");
        newUser.setPassword(passwordEncoder.encode(request.getPassword()));
        newUser.setFullName(request.getFullName());
        newUser.setEmployeeId(request.getEmployeeId());
        newUser.setBio(request.getBio());
        newUser.setRole(role);
        newUser.setActive(true);

        User savedUser = userRepository.save(newUser);
        return ResponseEntity.status(HttpStatus.CREATED).body(
                new RegistrationResponse(true, "Registration successful", savedUser.getId(), savedUser.getUsername())
        );
    }

    /** Login for Student/Staff users */
    @PostMapping("/login")
    public ResponseEntity<LoginResponse> login(@Valid @RequestBody LoginRequest request) {
        return performLogin(request, List.of("STUDENT", "STAFF"), "Only students and staff can login here.");
    }

    /** Login for Librarian users */
    @PostMapping("/login/librarian")
    public ResponseEntity<LoginResponse> librarianLogin(@Valid @RequestBody LoginRequest request) {
        return performLogin(request, List.of("LIBRARIAN"), "Only librarians can login here.");
    }

    /** Login for Author users */
    @PostMapping("/login/author")
    public ResponseEntity<LoginResponse> authorLogin(@Valid @RequestBody LoginRequest request) {
        return performLogin(request, List.of("AUTHOR"), "Only authors can login here.");
    }

    private ResponseEntity<LoginResponse> performLogin(LoginRequest request, List<String> allowedRoles, String roleErrorMessage) {
        return userRepository.findByUsername(request.getUsername())
                .map(user -> {
                    if (!passwordEncoder.matches(request.getPassword(), user.getPassword())) {
                        return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(loginError("Invalid credentials"));
                    }
                    if (!user.isActive()) {
                        return ResponseEntity.status(HttpStatus.FORBIDDEN).body(loginError("Account is deactivated. Please contact a librarian."));
                    }
                    if (!allowedRoles.contains(user.getRole())) {
                        return ResponseEntity.status(HttpStatus.FORBIDDEN).body(loginError("Access denied. " + roleErrorMessage));
                    }

                    user.setLastLoginAt(LocalDateTime.now());
                    userRepository.save(user);

                    String token = jwtService.issueToken(user.getId(), user.getUsername(), user.getRole());

                    return ResponseEntity.ok(new LoginResponse(true, "Login successful", user.getId(), user.getUsername(), user.getFullName(), user.getRole(), token));
                })
                .orElseGet(() -> ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(loginError("Invalid credentials")));
    }

    private LoginResponse loginError(String message) {
        return new LoginResponse(false, message, null, null, null, null, null);
    }

    private String normalizeRole(String rawRole) {
        if (rawRole == null || rawRole.trim().isEmpty()) {
            return "STUDENT";
        }
        String normalized = rawRole.trim().toUpperCase(Locale.ROOT);
        if (!ALLOWED_ROLES.contains(normalized)) {
            throw new IllegalArgumentException("Role must be one of STUDENT, STAFF, AUTHOR, LIBRARIAN");
        }
        return normalized;
    }

    @PutMapping("/profile/author/{userId}")
    public ResponseEntity<?> updateAuthorProfile(@PathVariable Long userId,
                                                 @Valid @RequestBody AuthorProfileUpdateRequest request,
                                                 @AuthenticationPrincipal LibraryPrincipal principal) {
        ownershipGuard.assertSelf(userId, principal);

        String currentPassword = request.getCurrentPassword();
        String nextBio = request.getBio() == null ? null : request.getBio().trim();
        String nextPassword = request.getPassword() == null ? "" : request.getPassword().trim();
        if (!nextPassword.isEmpty()) {
            PasswordValidator.PasswordValidationResult passwordValidation = PasswordValidator.validate(nextPassword);
            if (!passwordValidation.isValid()) {
                return ResponseEntity.badRequest().body(createError(passwordValidation.getMessage()));
            }
        }

        return userRepository.findById(userId)
                .map(user -> {
                    if (!"AUTHOR".equals(user.getRole())) {
                        return ResponseEntity.status(HttpStatus.FORBIDDEN).body(createError("Only author profile can be updated via this endpoint"));
                    }
                    if (!passwordEncoder.matches(currentPassword, user.getPassword())) {
                        return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(createError("Current password is incorrect"));
                    }

                    user.setFullName(request.getFullName().trim());
                    user.setBio(nextBio);
                    if (!nextPassword.isEmpty()) {
                        user.setPassword(passwordEncoder.encode(nextPassword));
                    }

                    User savedUser = userRepository.save(user);
                    Map<String, Object> response = new HashMap<>();
                    response.put("success", true);
                    response.put("message", "Profile updated successfully");
                    response.put("userId", savedUser.getId());
                    response.put("fullName", savedUser.getFullName());
                    response.put("bio", savedUser.getBio());
                    response.put("passwordChanged", !nextPassword.isEmpty());
                    return ResponseEntity.ok(response);
                })
                .orElseGet(() -> ResponseEntity.status(HttpStatus.NOT_FOUND).body(createError("User not found")));
    }

    @GetMapping("/profile/student/{userId}")
    public ResponseEntity<?> getStudentProfile(@PathVariable Long userId,
                                               @AuthenticationPrincipal LibraryPrincipal principal) {
        ownershipGuard.assertSelf(userId, principal);
        return userRepository.findById(userId)
                .map(user -> {
                    if (!"STUDENT".equals(user.getRole()) && !"STAFF".equals(user.getRole())) {
                        return ResponseEntity.status(HttpStatus.FORBIDDEN).body(createError("Only student/staff profile can be retrieved via this endpoint"));
                    }

                    Map<String, Object> response = new HashMap<>();
                    response.put("success", true);
                    response.put("userId", user.getId());
                    response.put("username", user.getUsername());
                    response.put("fullName", user.getFullName());
                    response.put("role", user.getRole());
                    response.put("email", user.getEmail());
                    return ResponseEntity.ok(response);
                })
                .orElseGet(() -> ResponseEntity.status(HttpStatus.NOT_FOUND).body(createError("User not found")));
    }

    @PutMapping("/profile/student/{userId}")
    public ResponseEntity<?> updateStudentProfile(@PathVariable Long userId,
                                                  @RequestBody Map<String, String> request,
                                                  @AuthenticationPrincipal LibraryPrincipal principal) {
        ownershipGuard.assertSelf(userId, principal);
        if (request == null) {
            return ResponseEntity.badRequest().body(createError("Request body is required"));
        }

        String fullName = request.get("fullName") == null ? "" : request.get("fullName").trim();
        String currentPassword = request.get("currentPassword") == null ? "" : request.get("currentPassword");
        String nextPassword = request.get("password") == null ? "" : request.get("password").trim();

        if (fullName.isEmpty()) {
            return ResponseEntity.badRequest().body(createError("Full Name is required"));
        }
        if (currentPassword.isEmpty()) {
            return ResponseEntity.badRequest().body(createError("Current password is required for profile updates"));
        }
        if (!nextPassword.isEmpty()) {
            PasswordValidator.PasswordValidationResult passwordValidation = PasswordValidator.validate(nextPassword);
            if (!passwordValidation.isValid()) {
                return ResponseEntity.badRequest().body(createError(passwordValidation.getMessage()));
            }
        }

        return userRepository.findById(userId)
                .map(user -> {
                    if (!"STUDENT".equals(user.getRole()) && !"STAFF".equals(user.getRole())) {
                        return ResponseEntity.status(HttpStatus.FORBIDDEN).body(createError("Only student/staff profile can be updated via this endpoint"));
                    }
                    if (!passwordEncoder.matches(currentPassword, user.getPassword())) {
                        return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(createError("Current password is incorrect"));
                    }

                    user.setFullName(fullName);
                    if (!nextPassword.isEmpty()) {
                        user.setPassword(passwordEncoder.encode(nextPassword));
                    }

                    User savedUser = userRepository.save(user);
                    Map<String, Object> userData = new HashMap<>();
                    userData.put("id", savedUser.getId());
                    userData.put("email", savedUser.getEmail());
                    userData.put("role", savedUser.getRole());
                    userData.put("fullName", savedUser.getFullName());

                    Map<String, Object> response = new HashMap<>();
                    response.put("success", true);
                    response.put("message", "Profile updated successfully");
                    response.put("user", userData);
                    response.put("passwordChanged", !nextPassword.isEmpty());
                    return ResponseEntity.ok(response);
                })
                .orElseGet(() -> ResponseEntity.status(HttpStatus.NOT_FOUND).body(createError("User not found")));
    }

    @PostMapping(value = "/profile/{userId}/avatar", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<?> uploadProfilePicture(
            @PathVariable Long userId,
            @RequestPart("avatar") MultipartFile avatar,
            @AuthenticationPrincipal LibraryPrincipal principal) {
        ownershipGuard.assertSelf(userId, principal);
        if (avatar == null || avatar.isEmpty()) {
            return ResponseEntity.badRequest().body(createError("Profile picture file is required"));
        }
        if (avatar.getSize() > 2 * 1024 * 1024) {
            return ResponseEntity.badRequest().body(createError("Profile picture must be less than 2MB"));
        }
        String contentType = avatar.getContentType();
        if (contentType == null || (!contentType.equals("image/jpeg") && !contentType.equals("image/png"))) {
            return ResponseEntity.badRequest().body(createError("Profile picture must be a JPG or PNG image"));
        }
        String originalFilename = avatar.getOriginalFilename();
        if (originalFilename != null) {
            String lower = originalFilename.toLowerCase();
            if (!lower.endsWith(".jpg") && !lower.endsWith(".jpeg") && !lower.endsWith(".png")) {
                return ResponseEntity.badRequest().body(createError("Profile picture must be a JPG or PNG image"));
            }
        }
        return userRepository.findById(userId)
                .<ResponseEntity<?>>map(user -> {
                    try {
                        user.setProfilePicture(avatar.getBytes());
                    } catch (IOException e) {
                        throw new IllegalStateException("Failed to read the uploaded profile picture", e);
                    }
                    user.setProfilePictureType(contentType);
                    userRepository.save(user);
                    Map<String, Object> response = new HashMap<>();
                    response.put("success", true);
                    response.put("message", "Profile picture updated successfully");
                    return ResponseEntity.ok(response);
                })
                .orElseGet(() -> ResponseEntity.status(HttpStatus.NOT_FOUND).body(createError("User not found")));
    }

    private Map<String, Object> createError(String message) {
        Map<String, Object> response = new HashMap<>();
        response.put("success", false);
        response.put("message", message);
        return response;
    }
}
