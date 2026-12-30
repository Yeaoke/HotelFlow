package com.example.app.dto.user.input;

import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public record UserInfoRequest(

    @Size(max = 100)
    @Pattern(regexp = "(?:|.*\\S.*\\S.*)")
    String firstname,

    @Size(max = 100)
    @Pattern(regexp = "(?:|.*\\S.*\\S.*)")
    String lastname,

    @Pattern(
        regexp = "^(?:|\\+[1-9]\\d{1,14})$",
        message = "Phone number must be in normal format"
    )
    String phoneNumber
) {}