package com.example.app.controllers.admin;

import com.example.app.dto.PageResponse;
import com.example.app.dto.user.input.UserInfoRequest;
import com.example.app.dto.user.output.UserUpdateResponse;
import com.example.app.exceptions.ConflictException;
import com.example.app.exceptions.UserNotFoundException;
import com.example.app.models.main.User;
import com.example.app.repos.main.UserRepository;
import com.example.app.security.CurrentUser;
import com.example.app.security.UserRole.UserRole;
import com.example.app.services.UserService;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.util.UUID;

@RestController
@RequestMapping("/admin/users")
@RequiredArgsConstructor
@SecurityRequirement(name = "Bearer Authentication")
public class AdminUserController {

    private final UserService userService;
    private final UserRepository users;

    @GetMapping
    public PageResponse<AdminUserResponse> listUsers(
        @RequestParam(name = "page", defaultValue = "0") int page,
        @RequestParam(name = "size", defaultValue = "20") int size
    ) {
        if (page < 0 || size < 1 || size > 100 || (long) page * size > Integer.MAX_VALUE) {
            throw new IllegalArgumentException("Invalid pagination");
        }

        var pageable = PageRequest.of(page, size, Sort.by("username", "id"));
        return PageResponse.from(users.findAll(pageable).map(AdminUserResponse::from));
    }

    @GetMapping("/{userId}")
    public AdminUserResponse getUser(@PathVariable("userId") UUID userId) {
        return AdminUserResponse.from(findUser(userId));
    }

    @PutMapping("/{userId}")
    public UserUpdateResponse updateUser(
        @PathVariable("userId") UUID userId,
        @Valid @RequestBody UserInfoRequest request
    ) {
        return userService.updateUserDetails(userId, request);
    }

    @DeleteMapping("/{userId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Transactional
    public void deleteUser(
        @PathVariable("userId") UUID userId,
        Authentication auth
    ) {
        if (userId.equals(CurrentUser.id(auth))) {
            throw new ConflictException("Cannot delete your own account");
        }

        if (findUser(userId).getRole() == UserRole.ADMIN) {
            throw new ConflictException("Cannot delete an administrator account");
        }

        userService.deleteUser(userId);
    }

    private User findUser(UUID userId) {
        return userService.getUserById(userId)
            .orElseThrow(() -> new UserNotFoundException("User not found"));
    }

    public record AdminUserResponse(
        UUID id,
        String username,
        String firstname,
        String lastname,
        String email,
        String phoneNumber,
        UserRole role,
        boolean verified
    ) {
        private static AdminUserResponse from(User user) {
            return new AdminUserResponse(
                user.getId(),
                user.getUsername(),
                user.getFirstname(),
                user.getLastname(),
                user.getEmail(),
                user.getPhoneNumber(),
                user.getRole(),
                user.isVerified()
            );
        }
    }
}