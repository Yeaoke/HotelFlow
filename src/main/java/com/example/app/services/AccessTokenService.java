package com.example.app.services;

import com.example.app.models.main.User;
import com.example.app.repos.token.TokenRepository;
import com.example.app.security.jwt.JwtService;
import lombok.RequiredArgsConstructor;
import org.springframework.core.io.ClassPathResource;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.data.redis.core.script.DefaultRedisScript;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class AccessTokenService {
    
    private final StringRedisTemplate redis;
    private final JwtService jwt;
    private final TokenRepository tokens;

    private static final DefaultRedisScript<Long> ROTATE = script("rotate");
    private static final DefaultRedisScript<Long> REVOKE = script("revoke");
    private static final DefaultRedisScript<Long> AUTHENTICATE = script("authenticate");

    private static DefaultRedisScript<Long> script(
        String name
    ) {
        var script = new DefaultRedisScript<Long>();
        
        script.setLocation(new ClassPathResource("redis/" + name + ".lua"));
        script.setResultType(Long.class);
        
        return script;
    }

    public void rotate(
        String token,
        UUID sessionId,
        String refreshHash
    ) {
        var claims = jwt.parse(token, "access");
        if (!sessionId.toString().equals(claims.get("sid", String.class))) {
            throw new BadCredentialsException("Invalid session");
        }
        Long result = redis.execute(ROTATE, List.of("access_session:" + sessionId),
            jwt.hashToken(token), sessionId.toString(),
            Long.toString(claims.getExpiration().getTime()), refreshHash);
        if (!Long.valueOf(1).equals(result)) {
            throw new BadCredentialsException("Expired or revoked token");
        }
    }

    public void revokeSession(
        String token,
        UUID sessionId
    ) {
        var claims = jwt.parse(token, "access");
        if (!sessionId.toString().equals(claims.get("sid", String.class))) {
            throw new BadCredentialsException("Invalid session");
        }
        Long result = redis.execute(REVOKE, List.of("access_session:" + sessionId),
            jwt.hashToken(token), Long.toString(claims.getExpiration().getTime()));
        if (!Long.valueOf(1).equals(result)) {
            throw new IllegalStateException("Redis did not acknowledge revocation");
        }
    }

    @Transactional
    public User authenticate(
        String token,
        UUID sessionId,
        UUID userId
    ) {
        var session = tokens.findByIdForAuthentication(sessionId)
            .orElseThrow(() -> new BadCredentialsException("Invalid session"));
        if (session.isLoggedOut() || !session.getExpiresAt().isAfter(Instant.now())
                || !userId.equals(session.getUser().getId())) {
            throw new BadCredentialsException("Invalid session");
        }
        String hash = jwt.hashToken(token);
        Long valid = redis.execute(AUTHENTICATE,
            List.of("access_session:" + sessionId, "access_token:" + hash, "revoked:" + hash),
            hash, sessionId.toString(), session.getTokenHash());
        if (!Long.valueOf(1).equals(valid)) {
            throw new BadCredentialsException("Invalid or revoked session");
        }
        User user = session.getUser();
        if (!user.isVerified() || !user.isEnabled() || !user.isAccountNonLocked()) {
            throw new BadCredentialsException("Invalid account");
        }
        return user;
    }
}
