package com.example.app;

import com.example.app.models.main.User;
import com.example.app.repos.main.UserRepository;
import com.example.app.repos.main.VerificationMailerRepository;
import com.example.app.security.UserRole.UserRole;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.testcontainers.containers.GenericContainer;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

import javax.imageio.ImageIO;
import java.awt.Color;
import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.time.Instant;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.ArgumentMatchers.matches;
import static org.mockito.Mockito.verify;

@Testcontainers
@SpringBootTest(
    webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT,
    properties = {"PROFILE=test", "CORS_ALLOWED_ORIGINS=http://127.0.0.1:5173,https://hotel.example.test"}
)
class ReservationSystemApplicationTests {

    private static final int REDIS_PORT = 6379;
    private static final String ROOM_JSON = """
        {"homeType":"Standard","address":"Photo-test","hasTV":true,"hasKitchen":false,
         "hasInternet":true,"hasAirCon":false,"hasWifi":true,"price":3000,
         "latitude":55.75,"longitude":37.61,"capacity":2,"imageUrl":"/room-images/legacy.jpg"}
        """;

    private final ObjectMapper json = new ObjectMapper();

    @Autowired
    private UserRepository users;

    @Autowired
    private PasswordEncoder passwords;

    @MockitoBean
    private VerificationMailerRepository mailer;

    @Container
    private static final PostgreSQLContainer<?> POSTGRES = new PostgreSQLContainer<>("postgres:18-alpine");

    @Container
    private static final GenericContainer<?> REDIS = new GenericContainer<>("redis:7.4-alpine")
        .withExposedPorts(REDIS_PORT);

    @DynamicPropertySource
    static void configureServices(DynamicPropertyRegistry registry) {
        registry.add("spring.datasource.url", POSTGRES::getJdbcUrl);
        registry.add("spring.datasource.username", POSTGRES::getUsername);
        registry.add("spring.datasource.password", POSTGRES::getPassword);
        registry.add("spring.data.redis.host", REDIS::getHost);
        registry.add("spring.data.redis.port", () -> REDIS.getMappedPort(REDIS_PORT));
    }

    @LocalServerPort
    private int port;

    @Test
    void applicationIsReadyAfterMigratingAnEmptyDatabase() throws Exception {
        var request = HttpRequest.newBuilder(URI.create("http://127.0.0.1:" + port + "/actuator/health/readiness"))
            .timeout(Duration.ofSeconds(10))
            .build();

        try (var client = HttpClient.newHttpClient()) {
            var response = client.send(request, HttpResponse.BodyHandlers.ofString());

            assertThat(response.statusCode()).isEqualTo(200);
            assertThat(response.body()).contains("\"status\":\"UP\"");
        }
    }

    @Test
    void registrationAcceptsConfiguredPublicOrigin() throws Exception {
        try (var client = HttpClient.newHttpClient()) {
            String origin = "https://hotel.example.test";
            var allowed = client.send(request("/auth/register")
                .header("Origin", origin)
                .header("Content-Type", "application/json")
                .POST(HttpRequest.BodyPublishers.ofString("{}"))
                .build(), HttpResponse.BodyHandlers.discarding());
            assertThat(allowed.statusCode()).isEqualTo(400);
            assertThat(allowed.headers().firstValue("Access-Control-Allow-Origin")).contains(origin);

            var unknown = client.send(request("/auth/register")
                .header("Origin", "https://other.example.test")
                .header("Content-Type", "application/json")
                .POST(HttpRequest.BodyPublishers.ofString("{}"))
                .build(), HttpResponse.BodyHandlers.discarding());
            assertThat(unknown.statusCode()).isEqualTo(403);
        }
    }

    @Test
    void registrationRequiresCurrentAgreementAndRecordsAcceptance() throws Exception {
        String username = "agreement-test";
        String email = username + "@example.test";
        String currentVersion = "2026-11-05.1";
        Map<String, Object> registration = new HashMap<>(Map.of(
            "username", username, "email", email, "password", "test-agreement-password",
            "agreementVersion", currentVersion
        ));

        try (var client = HttpClient.newHttpClient()) {
            var missing = sendRegistration(client, registration);
            assertThat(missing.statusCode()).isEqualTo(400);
            assertThat(missing.body()).contains("agreementAccepted");

            registration.put("agreementAccepted", false);
            var rejected = sendRegistration(client, registration);
            assertThat(rejected.statusCode()).isEqualTo(400);
            assertThat(rejected.body()).contains("agreementAccepted");

            registration.put("agreementAccepted", true);
            registration.put("agreementVersion", "old-version");
            var outdated = sendRegistration(client, registration);
            assertThat(outdated.statusCode()).isEqualTo(400);
            assertThat(outdated.body()).contains("Версия соглашения изменилась");
            assertThat(users.findByUsername(username)).isEmpty();

            registration.put("agreementVersion", currentVersion);
            Instant before = Instant.now().minusSeconds(1);
            assertThat(sendRegistration(client, registration).statusCode()).isEqualTo(201);
            var registered = users.findByUsername(username).orElseThrow();
            assertThat(registered.getAgreementVersion()).isEqualTo(currentVersion);
            assertThat(registered.getAgreementAcceptedAt()).isBetween(before, Instant.now());
            assertThat(registered.isVerified()).isFalse();
            verify(mailer).send(eq(email), matches("[0-9]{6}"));
        }
    }

    private HttpResponse<String> sendRegistration(HttpClient client, Map<String, Object> body) throws Exception {
        return client.send(request("/auth/register")
            .header("Content-Type", "application/json")
            .POST(HttpRequest.BodyPublishers.ofString(json.writeValueAsString(body)))
            .build(), HttpResponse.BodyHandlers.ofString());
    }

    @Test
    void administratorCanUploadAndReplaceRoomPhotos() throws Exception {
        byte[] first = png(Color.RED);
        byte[] second = png(Color.BLUE);
        byte[] third = png(Color.GREEN);
        try (var client = HttpClient.newHttpClient()) {
            String admin = login(client, "photo-admin", UserRole.ADMIN);
            String guest = login(client, "photo-guest", UserRole.USER);
            String create = "/admin/rooms/createRoom";

            assertThat(upload(client, create, "POST", guest, List.of(first), List.of()).statusCode()).isEqualTo(403);

            var created = upload(client, create, "POST", admin, List.of(first, second), List.of());
            assertThat(created.statusCode()).isEqualTo(201);
            JsonNode room = json.readTree(created.body());
            String roomId = room.path("id").asText();
            String update = "/admin/rooms/updateRoom?roomId=" + roomId;
            JsonNode photos = room.path("photos");
            assertThat(photos.size()).isEqualTo(2);
            String firstId = photos.get(0).path("id").asText();
            String firstUrl = photos.get(0).path("url").asText();
            String secondUrl = photos.get(1).path("url").asText();

            var image = client.send(request(firstUrl).build(), HttpResponse.BodyHandlers.ofByteArray());
            assertThat(image.statusCode()).isEqualTo(200);
            assertThat(image.headers().firstValue("Content-Type")).contains("image/png");
            assertThat(image.body()).isEqualTo(first);

            var overLimit = upload(client, update, "PUT", admin, List.of(third, third, third, third), List.of());
            assertThat(overLimit.statusCode()).isEqualTo(400);
            var rejected = upload(client, update, "PUT", admin, List.of(new byte[] {1, 2, 3}), List.of(firstId));
            assertThat(rejected.statusCode()).isEqualTo(400);
            assertThat(client.send(request(firstUrl).build(), HttpResponse.BodyHandlers.discarding()).statusCode())
                .isEqualTo(200);

            var saved = upload(client, update, "PUT", admin, List.of(third), List.of(firstId));
            assertThat(saved.statusCode()).isEqualTo(200);
            JsonNode updated = json.readTree(saved.body()).path("photos");
            assertThat(updated.size()).isEqualTo(2);
            assertThat(updated.get(0).path("url").asText()).isEqualTo(secondUrl);
            assertThat(client.send(request(firstUrl).build(), HttpResponse.BodyHandlers.discarding()).statusCode())
                .isEqualTo(404);
            var replacement = client.send(request(updated.get(1).path("url").asText()).build(),
                HttpResponse.BodyHandlers.ofByteArray());
            assertThat(replacement.body()).isEqualTo(third);

            var catalog = client.send(request("/rooms?address=Photo-test").build(), HttpResponse.BodyHandlers.ofString());
            assertThat(json.readTree(catalog.body()).path("content").get(0).path("photos")).isEqualTo(updated);

            var legacy = client.send(request(create)
                .header("Authorization", "Bearer " + admin)
                .header("Content-Type", "application/json")
                .POST(HttpRequest.BodyPublishers.ofString(ROOM_JSON.replace("Photo-test", "Legacy-test")))
                .build(), HttpResponse.BodyHandlers.ofString());
            assertThat(legacy.statusCode()).isEqualTo(201);
            assertThat(json.readTree(legacy.body()).path("imageUrl").asText()).isEqualTo("/room-images/legacy.jpg");
        }
    }

    private HttpRequest.Builder request(String path) {
        return HttpRequest.newBuilder(URI.create("http://127.0.0.1:" + port + path))
            .timeout(Duration.ofSeconds(15));
    }

    private String login(HttpClient client, String username, UserRole role) throws Exception {
        String password = "test-photo-password";
        User user = new User();
        user.setUsername(username);
        user.setPassword(passwords.encode(password));
        user.setRole(role);
        user.setEmail(username + "@example.test");
        user.setVerified(true);
        users.saveAndFlush(user);
        var response = client.send(request("/auth/login")
            .header("Content-Type", "application/json")
            .POST(HttpRequest.BodyPublishers.ofString(json.writeValueAsString(Map.of("username", username, "password", password))))
            .build(), HttpResponse.BodyHandlers.ofString());
        assertThat(response.statusCode()).isEqualTo(200);
        return json.readTree(response.body()).path("accessToken").asText();
    }

    private HttpResponse<String> upload(
        HttpClient client, String path, String method, String token, List<byte[]> images, List<String> removed
    ) throws Exception {
        String boundary = "hotelflow-test-" + UUID.randomUUID();
        var body = new ByteArrayOutputStream();
        writePart(body, boundary, "room", null, "application/json", ROOM_JSON.getBytes(StandardCharsets.UTF_8));
        for (byte[] image : images) {
            writePart(body, boundary, "photos", "photo.png", "image/png", image);
        }
        for (String id : removed) {
            writePart(body, boundary, "removedPhotoIds", null, "text/plain", id.getBytes(StandardCharsets.UTF_8));
        }
        body.writeBytes(("--" + boundary + "--\r\n").getBytes(StandardCharsets.US_ASCII));

        return client.send(request(path)
            .header("Authorization", "Bearer " + token)
            .header("Content-Type", "multipart/form-data; boundary=" + boundary)
            .method(method, HttpRequest.BodyPublishers.ofByteArray(body.toByteArray()))
            .build(), HttpResponse.BodyHandlers.ofString());
    }

    private void writePart(
        ByteArrayOutputStream out, String boundary, String name, String filename, String type, byte[] bytes
    ) {
        String headers = "--" + boundary + "\r\nContent-Disposition: form-data; name=\"" + name + "\""
            + (filename == null ? "" : "; filename=\"" + filename + "\"")
            + "\r\nContent-Type: " + type + "\r\n\r\n";
        out.writeBytes(headers.getBytes(StandardCharsets.US_ASCII));
        out.writeBytes(bytes);
        out.writeBytes("\r\n".getBytes(StandardCharsets.US_ASCII));
    }

    private byte[] png(Color color) throws IOException {
        var image = new BufferedImage(1, 1, BufferedImage.TYPE_INT_RGB);
        image.setRGB(0, 0, color.getRGB());
        var output = new ByteArrayOutputStream();
        ImageIO.write(image, "png", output);
        return output.toByteArray();
    }

}
