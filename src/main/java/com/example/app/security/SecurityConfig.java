package com.example.app.security;

import com.example.app.security.jwt.JwtFilter;
import lombok.RequiredArgsConstructor;

import java.util.List;

import org.springframework.boot.web.servlet.FilterRegistrationBean;
import org.springframework.context.annotation.*;
import org.springframework.http.HttpMethod;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.config.annotation.authentication.configuration.AuthenticationConfiguration;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.CorsConfigurationSource;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;

@Configuration
@EnableWebSecurity
@RequiredArgsConstructor
public class SecurityConfig {

    private final JwtFilter filter;

    @Bean SecurityFilterChain securityFilterChain(
        HttpSecurity http
    ) throws Exception {
        return http.csrf(csrf -> csrf.disable())
            .sessionManagement(s -> s.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
            .requestCache(c -> c.disable())
            .cors(cors -> cors.configurationSource(corsConfigurationSource()))
            .authorizeHttpRequests(a -> a
                .requestMatchers(
                    HttpMethod.POST,
                    "/api/rooms"
                ).hasRole("ADMIN")
                .requestMatchers(
                    HttpMethod.POST,
                    "/api/auth/register",
                    "/api/auth/register/verify",
                    "/api/auth/register/resend",
                    "/api/auth/login",
                    "/api/auth/refresh"
                ).permitAll()
                .requestMatchers(
                    HttpMethod.PUT,
                    "/api/rooms/**"
                ).hasRole("ADMIN")
                .requestMatchers(
                    HttpMethod.GET,
                    "/api/rooms",
                    "/api/rooms/**",
                    "/actuator/health",
                    "/actuator/health/liveness",
                    "/actuator/health/readiness"
                ).permitAll()
                .requestMatchers(
                    HttpMethod.DELETE,
                    "/api/rooms/**"
                ).hasRole("ADMIN")
                .requestMatchers(
                    "/swagger-ui.html",
                    "/swagger-ui/**",
                    "/v3/api-docs/**"
                ).permitAll()
                .requestMatchers("/actuator/**", "/api/admin/**").hasRole("ADMIN")
                .anyRequest().authenticated()
            )
            .exceptionHandling(e -> e
                .authenticationEntryPoint((req, res, ex) -> SecurityErrors.write(res, 401, "Authentication required", req.getRequestURI()))
                .accessDeniedHandler((req, res, ex) -> SecurityErrors.write(res, 403, "Access denied", req.getRequestURI())))
            .logout(l -> l.disable())
            .addFilterBefore(filter,UsernamePasswordAuthenticationFilter.class).build();
    }

    @Bean FilterRegistrationBean<JwtFilter> jwtFilterRegistration() {
        var registration = new FilterRegistrationBean<>(filter);
        
        registration.setEnabled(false);
        
        return registration;
    }

    @Bean PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder();
    }
    
    @Bean AuthenticationManager authenticationManager(
        AuthenticationConfiguration config
    ) throws Exception {
        return config.getAuthenticationManager();
    }

    @Bean CorsConfigurationSource corsConfigurationSource() {
        var config = new CorsConfiguration();

        config.setAllowedOrigins(List.of(
            "http://127.0.0.1:5173",
            "http://localhost:5173"
        ));

        config.setAllowedMethods(
            List.of(
                HttpMethod.GET.toString(),
                HttpMethod.POST.toString(),
                HttpMethod.DELETE.toString(),
                HttpMethod.PATCH.toString(),
                HttpMethod.PUT.toString(),
                HttpMethod.OPTIONS.toString()
            )
        );

        config.setAllowedHeaders(
            List.of(
                "Authorization",
                "Content-Type"
            )
        );

        config.setExposedHeaders(List.of("Location"));

        var source = new UrlBasedCorsConfigurationSource();

        source.registerCorsConfiguration("/api/**", config);

        return source;
    }
}
