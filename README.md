# HotelFlow

![Java](https://img.shields.io/badge/Java-21-orange)
![Spring Boot](https://img.shields.io/badge/Spring%20Boot-4.1.1-brightgreen)
![Spring Security](https://img.shields.io/badge/Spring%20Security-Security-6DB33F)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-18-336791)
![Redis](https://img.shields.io/badge/Redis-Cache-DC382D)
![JWT](https://img.shields.io/badge/JWT-Authentication-000000)
![Docker](https://img.shields.io/badge/Docker-Containerization-2496ED)
![Maven](https://img.shields.io/badge/Maven-Build-C71A36)
![Swagger](https://img.shields.io/badge/Swagger-OpenAPI-85EA2D)

**HotelFlow** — REST API-платформа для управления гостиничными номерами, бронированиями, пользователями и отзывами.

Проект реализован на Java 21 с использованием Spring Boot, Spring Security, PostgreSQL и Redis.

Платформа поддерживает регистрацию и подтверждение пользователей, JWT-аутентификацию, управление гостиничными номерами, проверку доступности на выбранный период, автоматический расчёт стоимости проживания и публикацию отзывов.

Для обеспечения согласованности данных при конкурентном бронировании используются транзакции и пессимистические блокировки PostgreSQL.

## Содержание

- [Возможности](#возможности)
- [Технологический стек](#технологический-стек)
- [Архитектура](#архитектура)
- [Модель данных](#модель-данных)
- [Аутентификация и авторизация](#аутентификация-и-авторизация)
- [Механизм бронирования](#механизм-бронирования)
- [REST API](#rest-api)
- [Запуск проекта](#запуск-проекта)
- [Конфигурация](#конфигурация)
- [Примеры использования](#примеры-использования)
- [Документация API](#документация-api)
- [Тестирование](#тестирование)
- [Известные ограничения](#известные-ограничения)
- [Планы развития](#планы-развития)

## Возможности

### Пользователи

- Регистрация пользователей.
- Проверка уникальности имени пользователя и электронной почты.
- Подтверждение регистрации с помощью OTP-кода.
- Аутентификация по имени пользователя и паролю.
- Получение информации о текущем пользователе.
- Редактирование профиля.
- Выход из системы.

### Гостиничные номера

- Создание гостиничных номеров.
- Получение списка доступных в системе номеров.
- Получение информации о номере по идентификатору.
- Хранение стоимости проживания.
- Хранение географических координат.
- Управление характеристиками и удобствами номера.
- Удаление номера с проверкой владельца.

### Бронирования

- Создание бронирования на выбранный период.
- Проверка доступности номера.
- Проверка корректности дат проживания.
- Автоматический расчёт итоговой стоимости.
- Защита от конкурентного бронирования.
- Изменение номера и периода проживания.
- Управление статусом бронирования.
- Получение бронирований текущего пользователя.
- Удаление бронирования.

### Отзывы

- Создание отзыва на основании бронирования.
- Оценка проживания по шкале от 1 до 10.
- Получение отзывов.
- Удаление отзывов с проверкой принадлежности.

### Инфраструктура

- JWT-аутентификация.
- Хеширование паролей с использованием BCrypt.
- Хранение временных данных в Redis.
- Пакетное развёртывание приложения через Docker Compose.
- Валидация входящих запросов.
- Централизованная обработка исключений.
- Документирование REST API через Swagger UI.
- Автоматизированное тестирование.

## Технологический стек

| Технология | Назначение |
|---|---|
| Java 21 | Основной язык разработки |
| Spring Boot 4.1.1 | Конфигурация и запуск приложения |
| Spring Web MVC | Реализация REST API |
| Spring Security | Аутентификация и управление доступом |
| Spring Data JPA | Взаимодействие с базой данных |
| Hibernate | Объектно-реляционное отображение |
| PostgreSQL 18 | Основное хранилище данных |
| Spring Data Redis | Взаимодействие с Redis |
| Redis | Хранение OTP-кодов и access-токенов |
| JJWT 0.13.0 | Создание и проверка JWT |
| BCrypt | Хеширование паролей |
| Jakarta Validation | Валидация входящих данных |
| HikariCP | Управление пулом соединений |
| Lombok | Сокращение шаблонного кода |
| Log4j2 | Логирование |
| Springdoc OpenAPI 3.0.0 | Документирование API |
| JUnit | Автоматизированное тестирование |
| Mockito | Изолированное тестирование компонентов |
| MockMvc | Тестирование HTTP-контроллеров |
| Maven | Сборка и управление зависимостями |
| Docker | Контейнеризация приложения |
| Docker Compose | Управление инфраструктурой |

## Архитектура

HotelFlow реализован в виде монолитного Spring Boot-приложения с многослойной архитектурой.

Каждый слой отвечает за определённую часть обработки запроса, что позволяет независимо развивать бизнес-логику, механизмы безопасности и взаимодействие с хранилищами данных.

```mermaid
flowchart TD
    A["Client"] --> B["Spring Security Filter Chain"]
    B --> C["REST Controllers"]

    C --> D["AuthenticationService"]
    C --> E["UserService"]
    C --> F["RoomService"]
    C --> G["ReservationService"]
    C --> H["ReviewService"]

    D --> I["JwtService"]
    D --> J["OtpService"]
    D --> K["AccessTokenService"]

    D --> L["Spring Data JPA"]
    E --> L
    F --> L
    G --> L
    H --> L

    L --> M[("PostgreSQL")]

    J --> N[("Redis")]
    K --> N
```

### Основные слои

| Слой | Ответственность |
|---|---|
| Controllers | Приём HTTP-запросов и формирование ответов |
| Services | Реализация бизнес-логики |
| Repositories | Выполнение запросов к базе данных |
| Models | Представление сущностей предметной области |
| DTO | Передача данных между клиентом и приложением |
| Security | Аутентификация и контроль доступа |
| Exceptions | Обработка ошибок приложения |

### Основные компоненты

| Компонент | Назначение |
|---|---|
| `AuthenticationService` | Регистрация, подтверждение аккаунта и вход |
| `UserService` | Управление пользовательскими данными |
| `RoomService` | Управление гостиничными номерами |
| `ReservationService` | Управление бронированиями |
| `ReviewService` | Управление отзывами |
| `JwtService` | Создание и проверка JWT |
| `JwtFilter` | Обработка JWT во входящих запросах |
| `OtpService` | Генерация и проверка одноразовых кодов |
| `AccessTokenService` | Хранение и отзыв access-токенов |
| `CustomLogoutHandler` | Обработка выхода пользователя |
| `SecurityConfig` | Конфигурация Spring Security |

### Структура проекта

```text
HotelFlow/
├── .mvn/
├── src/
│   ├── main/
│   │   ├── java/com/example/app/
│   │   │   ├── controllers/
│   │   │   ├── dto/
│   │   │   ├── exceptions/
│   │   │   ├── models/
│   │   │   ├── repos/
│   │   │   ├── security/
│   │   │   └── services/
│   │   └── resources/
│   │       └── application.yaml
│   └── test/
├── Dockerfile
├── docker-compose.yaml
├── mvnw
├── mvnw.cmd
└── pom.xml
```

## Модель данных

Основными сущностями системы являются пользователь, гостиничный номер, бронирование, отзыв и refresh-токен.

```mermaid
erDiagram
    USER ||--o{ ROOM : owns
    USER ||--o{ RESERVATION : creates
    USER ||--o{ REFRESH_TOKEN : has
    ROOM ||--o{ RESERVATION : contains
    RESERVATION ||--o{ REVIEW : receives

    USER {
        UUID id PK
        String username
        String email
        String password
        String firstname
        String lastname
        String phoneNumber
        String role
        Boolean isVerified
    }

    ROOM {
        UUID id PK
        UUID owner_id FK
        String homeType
        String address
        Boolean hasTV
        Boolean hasKitchen
        Boolean hasInternet
        Boolean hasAirCon
        Long price
        Double latitude
        Double longitude
    }

    RESERVATION {
        UUID id PK
        UUID user_id FK
        UUID room_id FK
        LocalDate startDate
        LocalDate endDate
        Long price
        String status
    }

    REVIEW {
        UUID id PK
        UUID reservation_id FK
        Integer rating
    }

    REFRESH_TOKEN {
        UUID user_id FK
        String tokenHash
        Boolean loggedOut
    }
```

Диаграмма отображает логическую модель данных и основные связи между сущностями.

### Назначение хранилищ

| Хранилище | Данные |
|---|---|
| PostgreSQL | Пользователи |
| PostgreSQL | Гостиничные номера |
| PostgreSQL | Бронирования |
| PostgreSQL | Отзывы |
| PostgreSQL | Хеши refresh-токенов |
| Redis | Временные OTP-коды |
| Redis | Данные access-токенов |

## Аутентификация и авторизация

В проекте используется Spring Security с политикой управления сессиями `STATELESS`.

Для аутентификации применяются JWT-токены. Пароли пользователей сохраняются в виде BCrypt-хешей.

### Регистрация пользователя

```mermaid
sequenceDiagram
    actor Client
    participant API as HotelFlow
    participant DB as PostgreSQL
    participant Redis

    Client->>API: POST /api/auth/register
    API->>DB: Проверка username и email
    DB-->>API: Результат проверки
    API->>API: Хеширование пароля
    API->>DB: Сохранение пользователя
    API->>API: Генерация OTP
    API->>Redis: Сохранение OTP с TTL
    API-->>Client: Результат регистрации и OTP

    Client->>API: POST /api/auth/register/verify
    API->>Redis: Проверка OTP
    Redis-->>API: Результат проверки
    API->>DB: Подтверждение пользователя
    API-->>Client: Аккаунт подтверждён
```

При регистрации создаётся неподтверждённая учётная запись и генерируется шестизначный одноразовый код.

В текущей реализации OTP возвращается в ответе регистрации для локального тестирования.

### Вход в систему

```mermaid
sequenceDiagram
    actor Client
    participant API as HotelFlow
    participant Security as Spring Security
    participant DB as PostgreSQL
    participant Redis

    Client->>API: POST /api/auth/login
    API->>Security: Проверка учётных данных
    Security->>DB: Получение пользователя
    DB-->>Security: Данные пользователя
    Security-->>API: Результат аутентификации
    API->>API: Проверка подтверждения аккаунта
    API->>API: Генерация JWT
    API->>Redis: Сохранение access-токена
    API->>DB: Сохранение хеша refresh-токена
    API-->>Client: Access Token и Refresh Token
```

### Время жизни токенов

| Тип | Время жизни по умолчанию | Хранилище |
|---|---:|---|
| OTP | 5 минут | Redis |
| Access Token | 10 часов | Redis |
| Refresh Token | 70 часов | PostgreSQL, в виде хеша |

### Передача JWT

Для обращения к защищённым ресурсам необходимо передавать access-токен в HTTP-заголовке.

```http
Authorization: Bearer <access_token>
```

### Выход из системы

```http
POST /api/auth/logout
Authorization: Bearer <access_token>
```

Обработчик `CustomLogoutHandler` вызывает механизм отзыва access-токена в Redis.

Ответ при успешном выполнении:

```http
HTTP/1.1 204 No Content
```

Проверка отозванных токенов на уровне JWT-фильтра требует дополнительной доработки.

## Механизм бронирования

### Бизнес-правила

При создании бронирования выполняются следующие проверки:

- Пользователь должен существовать.
- Гостиничный номер должен существовать.
- Дата заезда не может находиться в прошлом.
- Дата выезда должна находиться в будущем.
- Дата заезда должна предшествовать дате выезда.
- Минимальная продолжительность проживания составляет 1 ночь.
- Максимальная продолжительность проживания составляет 30 ночей.
- Номер должен быть свободен на выбранный период.

При успешном создании бронированию присваивается статус `APPROVED`.

### Алгоритм создания бронирования

```mermaid
flowchart TD
    A["Запрос на бронирование"] --> B["Валидация входных данных"]
    B --> C{"Даты корректны?"}

    C -- Нет --> D["Ошибка валидации"]
    C -- Да --> E["Получение пользователя"]

    E --> F["Получение номера с блокировкой"]
    F --> G["Проверка пересечения дат"]

    G --> H{"Номер свободен?"}

    H -- Нет --> I["RoomAlreadyReservedException"]
    H -- Да --> J["Расчёт стоимости"]

    J --> K["Создание бронирования"]
    K --> L["Сохранение в PostgreSQL"]
    L --> M["Завершение транзакции"]
    M --> N["201 Created"]
```

### Проверка пересечения дат

Для определения доступности номера используется условие пересечения временных интервалов.

```sql
existing_start_date < requested_end_date
AND existing_end_date > requested_start_date
```

Пример для существующего бронирования с 10 по 15 июня:

| Запрашиваемый период | Результат |
|---|---|
| 5–10 июня | Доступно |
| 8–12 июня | Занято |
| 10–15 июня | Занято |
| 11–14 июня | Занято |
| 13–18 июня | Занято |
| 15–20 июня | Доступно |

Дата выезда одного гостя может совпадать с датой заезда другого.

### Защита от конкурентного бронирования

Для предотвращения одновременного создания пересекающихся бронирований используются:

- `@Transactional`
- `@Lock(LockModeType.PESSIMISTIC_WRITE)`
- Проверка доступности внутри транзакции.

Получение номера с блокировкой выполняется через `RoomRepository`.

```java
@Lock(LockModeType.PESSIMISTIC_WRITE)
@Query("SELECT r FROM Room r WHERE r.id = :id")
Optional<Room> findByIdForUpdate(@Param("id") UUID id);
```

При одновременной отправке двух запросов на бронирование одного номера второй запрос ожидает завершения транзакции первого запроса.

```mermaid
sequenceDiagram
    participant A as Пользователь A
    participant B as Пользователь B
    participant API as ReservationService
    participant DB as PostgreSQL

    A->>API: Бронирование номера
    API->>DB: SELECT FOR UPDATE
    DB-->>API: Блокировка получена

    B->>API: Бронирование того же номера
    API->>DB: SELECT FOR UPDATE
    Note over B,DB: Ожидание освобождения блокировки

    API->>DB: Проверка доступности для A
    API->>DB: INSERT Reservation
    API->>DB: COMMIT
    API-->>A: 201 Created

    DB-->>API: Блокировка получена для B
    API->>DB: Повторная проверка доступности
    DB-->>API: Номер занят
    API-->>B: Ошибка бронирования
```

Такой механизм позволяет последовательно обрабатывать конкурирующие операции для одного номера.

### Расчёт стоимости

Итоговая стоимость вычисляется на основании количества ночей и стоимости проживания за одну ночь.

```java
long days = ChronoUnit.DAYS.between(startDate, endDate);

long totalPrice = Math.multiplyExact(
    room.getPrice(),
    days
);
```

Пример расчёта:

| Параметр | Значение |
|---|---:|
| Стоимость за ночь | 3 500 ₽ |
| Дата заезда | 10 июня |
| Дата выезда | 15 июня |
| Количество ночей | 5 |
| Итоговая стоимость | 17 500 ₽ |

### Статусы бронирования

| Статус | Описание |
|---|---|
| `PENDING` | Ожидает подтверждения |
| `APPROVED` | Подтверждено |
| `CANCELED` | Отменено |
| `FREE` | Свободно |

## REST API

Базовый адрес локального приложения:

```text
http://localhost:8080
```

### Authentication & Users

| Метод | Endpoint | Назначение |
|---|---|---|
| POST | `/api/auth/register` | Регистрация пользователя |
| POST | `/api/auth/register/verify` | Подтверждение регистрации |
| POST | `/api/auth/login` | Вход в систему |
| POST | `/api/auth/logout` | Выход из системы |
| GET | `/api/auth/me` | Получение текущего пользователя |
| PUT | `/api/auth/me/update` | Обновление профиля |

### Rooms

| Метод | Endpoint | Назначение |
|---|---|---|
| GET | `/api/rooms` | Получение списка номеров |
| GET | `/api/rooms/{id}` | Получение номера по ID |
| POST | `/api/rooms/create` | Создание номера |
| DELETE | `/api/rooms/{id}` | Удаление номера |

### Reservations

| Метод | Endpoint | Назначение |
|---|---|---|
| GET | `/api/reservations` | Получение бронирований пользователя |
| GET | `/api/reservations/{id}` | Получение бронирования по ID |
| POST | `/api/reservations` | Создание бронирования |
| PUT | `/api/reservations/{id}` | Изменение бронирования |
| PATCH | `/api/reservations/{id}/status` | Изменение статуса |
| DELETE | `/api/reservations/delete/{id}` | Удаление бронирования |

### Reviews

| Метод | Endpoint | Назначение |
|---|---|---|
| POST | `/api/reservations/{reservationId}/reviews` | Создание отзыва |
| GET | `/api/reservations/{reservationId}/reviews` | Получение списка отзывов |
| GET | `/api/reservations/{reservationId}/reviews/{reviewId}` | Получение отзыва по ID |
| DELETE | `/api/reservations/{reservationId}/reviews/{reviewId}` | Удаление отзыва |

## Запуск проекта

### Требования

Для запуска через Docker необходимы:

- Git.
- Docker.
- Docker Compose.

Для локальной разработки без контейнеризации приложения дополнительно необходимы:

- JDK 21.
- PostgreSQL.
- Redis.

Maven Wrapper включён в проект.

### 1. Клонирование репозитория

```bash
git clone https://github.com/Yeaoke/HotelFlow.git
cd HotelFlow
```

### 2. Настройка переменных окружения

Создайте файл `.env` в корневой директории проекта рядом с `docker-compose.yaml`.

```dotenv
PROFILE=prod

POSTGRES_DB=reservation_info
POSTGRES_USERNAME=postgres
POSTGRES_PASSWORD=replace_with_database_password

SECRET_KEY=replace_with_random_secret_key

ACCESS_TOKEN_EXPIRATION=36000000
REFRESH_TOKEN_EXPIRATION=252000000

REDIS_HOST_PROD=redis
REDIS_HOST_DEV=localhost
REDIS_PORT=6379
```

Для генерации случайного JWT-секрета можно использовать OpenSSL.

```bash
openssl rand -base64 64
```

Полученное значение необходимо установить в `SECRET_KEY`.

Не добавляйте `.env` с действующими учётными данными в репозиторий.

### 3. Первый локальный запуск через Docker Compose

В основной конфигурации Docker Compose приложению передаётся только активный профиль Spring.

Для передачи остальных переменных окружения и автоматического создания таблиц в локальной базе данных создайте файл `docker-compose.override.yaml` в корне проекта.

```yaml
services:
  hotelflow:
    env_file:
      - .env

    environment:
      SPRING_PROFILES_ACTIVE: prod
      SPRING_JPA_HIBERNATE_DDL_AUTO: update
```

Параметр `SPRING_JPA_HIBERNATE_DDL_AUTO=update` предназначен для локальной разработки с новой базой данных.

Для production-окружения необходимо предварительно подготовить схему базы данных и использовать `validate`.

### 4. Сборка и запуск контейнеров

```bash
docker compose up --build -d
```

Docker Compose запускает три сервиса.

| Сервис | Контейнер | Назначение |
|---|---|---|
| `database` | `hotelflow-postgres` | PostgreSQL |
| `redis` | `hotelflow-redis` | Redis |
| `hotelflow` | `hotelflow-app` | Spring Boot-приложение |

```mermaid
flowchart TD
    A["Client"] -->|"HTTP :8080"| B["HotelFlow"]

    subgraph Docker["Docker Compose"]
        B -->|"JDBC :5432"| C[("PostgreSQL")]
        B -->|"TCP :6379"| D[("Redis")]

        C --> E["postgres_data"]
        D --> F["redis_data"]
    end
```

Приложение запускается после успешного прохождения healthcheck PostgreSQL и Redis.

### 5. Проверка состояния контейнеров

```bash
docker compose ps
```

Просмотр логов приложения:

```bash
docker compose logs -f hotelflow
```

Просмотр логов PostgreSQL:

```bash
docker compose logs -f database
```

Проверка доступности Redis:

```bash
docker compose exec redis redis-cli ping
```

Ожидаемый ответ:

```text
PONG
```

### 6. Остановка приложения

```bash
docker compose down
```

Именованные тома PostgreSQL и Redis сохраняются после остановки контейнеров.

### Локальный запуск без Docker

Для локальной разработки необходимо запустить PostgreSQL и Redis, создать базу данных и установить переменные окружения.

```sql
CREATE DATABASE reservation_info;
```

Пример для Windows PowerShell:

```powershell
$env:PROFILE="dev"
$env:POSTGRES_USERNAME="postgres"
$env:POSTGRES_PASSWORD="<database-password>"
$env:SECRET_KEY="<random-jwt-secret>"
$env:REDIS_HOST_DEV="localhost"
$env:REDIS_PORT="6379"
```

Запуск приложения:

```powershell
.\mvnw.cmd spring-boot:run
```

Linux / macOS:

```bash
./mvnw spring-boot:run
```

При запуске вне Docker переменные окружения необходимо передать процессу приложения через оболочку или настройки IDE.

## Конфигурация

Основной файл конфигурации — [`application.yaml`](src/main/resources/application.yaml).

### Профили Spring

| Параметр | dev | prod |
|---|---|---|
| PostgreSQL Host | `localhost` | `database` |
| PostgreSQL Port | `5432` | `5432` |
| Redis Host | `localhost` | `redis` |
| Redis Port | `6379` | `6379` |
| Hibernate DDL | `update` | `validate` |
| SQL Logging | Включено | Выключено |
| Уровень логирования приложения | DEBUG | INFO |

### Переменные окружения

| Переменная | Назначение |
|---|---|
| `PROFILE` | Активный профиль Spring |
| `POSTGRES_DB` | Имя создаваемой базы данных PostgreSQL |
| `POSTGRES_USERNAME` | Имя пользователя PostgreSQL |
| `POSTGRES_PASSWORD` | Пароль PostgreSQL |
| `SECRET_KEY` | Секретный ключ подписи JWT |
| `ACCESS_TOKEN_EXPIRATION` | Время жизни access-токена в миллисекундах |
| `REFRESH_TOKEN_EXPIRATION` | Время жизни refresh-токена в миллисекундах |
| `REDIS_HOST_DEV` | Адрес Redis для локального окружения |
| `REDIS_HOST_PROD` | Адрес Redis для контейнерного окружения |
| `REDIS_PORT` | Порт Redis |

В текущей конфигурации JDBC URL использует фиксированное имя базы данных `reservation_info`.

### Пул соединений HikariCP

| Параметр | Значение |
|---|---:|
| `connection-timeout` | 20 секунд |
| `minimum-idle` | 5 |
| `maximum-pool-size` | 12 |
| `idle-timeout` | 5 минут |
| `max-lifetime` | 20 минут |

### Конфигурация Redis

| Параметр | Значение |
|---|---|
| Порт | 6379 |
| Максимальный объём памяти | 512 МБ |
| Персистентность | AOF |
| Хранилище | Docker Volume |
| TTL одноразового кода | 5 минут |

## Примеры использования

### Регистрация пользователя

```http
POST /api/auth/register
Content-Type: application/json
```

```json
{
  "username": "alex",
  "email": "alex@example.com",
  "password": "Example@123"
}
```

Требования к паролю:

- Минимум 8 символов.
- Минимум одна заглавная латинская буква.
- Минимум одна строчная латинская буква.
- Минимум одна цифра.
- Минимум один специальный символ из `@#$%^&+=!`.
- Отсутствие пробелов.

Пример ответа:

```json
{
  "message": "Registration was successfully completed. Verify your account.",
  "username": "alex",
  "OTPCode": "482193"
}
```

### Подтверждение регистрации

```http
POST /api/auth/register/verify
Content-Type: application/json
```

```json
{
  "username": "alex",
  "OTPCode": "482193"
}
```

### Вход в систему

```http
POST /api/auth/login
Content-Type: application/json
```

```json
{
  "username": "alex",
  "password": "Example@123"
}
```

Пример ответа:

```json
{
  "accessToken": "<access-token>",
  "refreshToken": "<refresh-token>"
}
```

### Получение профиля

```http
GET /api/auth/me
Authorization: Bearer <access-token>
```

### Создание гостиничного номера

```http
POST /api/rooms/create
Authorization: Bearer <access-token>
Content-Type: application/json
```

```json
{
  "homeType": "Apartment",
  "address": "Москва, ул. Тверская, 15",
  "hasTV": true,
  "hasKitchen": true,
  "hasInternet": true,
  "hasAirCon": true,
  "price": 3500,
  "userId": "019b91de-4731-7000-8000-000000000001",
  "latitude": 55.7641,
  "longitude": 37.6053
}
```

### Создание бронирования

```http
POST /api/reservations
Authorization: Bearer <access-token>
Content-Type: application/json
```

```json
{
  "roomId": "019b91de-4731-7000-8000-000000000002",
  "start_date": "2027-06-10",
  "end_date": "2027-06-15"
}
```

Идентификаторы в примерах необходимо заменить на UUID существующих записей, а даты проживания выбрать с учётом текущей даты.

Стоимость бронирования рассчитывается на стороне сервера.

### Изменение статуса бронирования

```http
PATCH /api/reservations/{id}/status?status=CANCELED
Authorization: Bearer <access-token>
```

### Создание отзыва

```http
POST /api/reservations/019b91de-4731-7000-8000-000000000003/reviews
Authorization: Bearer <access-token>
Content-Type: application/json
```

```json
{
  "reservationId": "019b91de-4731-7000-8000-000000000003",
  "rating": 9
}
```

Допустимая оценка составляет от 1 до 10 включительно.

## Документация API

После запуска приложения доступна интерактивная документация Swagger UI.

| Ресурс | URL |
|---|---|
| Swagger UI | [http://localhost:8080/swagger-ui/index.html](http://localhost:8080/swagger-ui/index.html) |
| OpenAPI JSON | [http://localhost:8080/v3/api-docs](http://localhost:8080/v3/api-docs) |

Swagger UI позволяет:

- Просматривать доступные HTTP-методы.
- Изучать структуру запросов и ответов.
- Выполнять запросы непосредственно из браузера.
- Передавать JWT через механизм авторизации.
- Просматривать схемы DTO и возможные HTTP-ответы.

## Тестирование

Для автоматизированного тестирования используются JUnit, Mockito и средства тестирования Spring Boot.

### Запуск тестов

Windows:

```powershell
.\mvnw.cmd clean test
```

Linux / macOS:

```bash
./mvnw clean test
```

### Сборка проекта с тестами

```bash
./mvnw clean package
```

### Сборка без выполнения тестов

```bash
./mvnw clean package -DskipTests
```

### Основные сценарии проверки

- Регистрация пользователя.
- Обработка существующего имени пользователя.
- Подтверждение аккаунта.
- Обработка некорректного OTP-кода.
- Аутентификация пользователя.
- Проверка входящих DTO.
- Создание бронирования.
- Проверка пересечения периодов проживания.
- Обработка недоступного номера.
- Проверка принадлежности ресурсов.
- Создание и получение отзывов.

## Известные ограничения

Проект находится в активной разработке.

- OTP-код возвращается в ответе регистрации. Для production требуется отдельный канал доставки.
- Проверка JWT требует согласования идентификатора пользователя в токене и механизма поиска пользователя.
- Проверка отзыва access-токена через Redis требует интеграции с JWT-фильтром.
- Отдельный endpoint обновления пары токенов пока не реализован.
- Проверка доступности номера учитывает пересекающиеся бронирования независимо от их статуса.
- Получение списка отзывов требует фильтрации по идентификатору бронирования.
- Производственный профиль ожидает заранее подготовленную структуру базы данных.
- Автоматические миграции схемы базы данных пока не подключены.

## Планы развития

### Безопасность

- [ ] Реализация обновления access-токена через refresh-токен.
- [ ] Реализация ротации refresh-токенов.
- [ ] Завершение интеграции проверки access-токенов с Redis.
- [ ] Реализация доставки OTP-кодов по электронной почте.
- [ ] Ограничение количества попыток аутентификации.
- [ ] Расширение ролевой модели доступа.

### Бизнес-логика

- [ ] Поиск и фильтрация гостиничных номеров.
- [ ] Пагинация и сортировка результатов.
- [ ] Поиск свободных номеров на выбранный период.
- [ ] Расширение жизненного цикла бронирований.
- [ ] Расчёт среднего рейтинга номеров.
- [ ] Поддержка фотографий гостиничных номеров.

### Инфраструктура

- [ ] Внедрение Flyway.
- [ ] Интеграционное тестирование с Testcontainers.
- [ ] Настройка CI/CD через GitHub Actions.
- [ ] Подключение Spring Boot Actuator.
- [ ] Сбор метрик через Prometheus.
- [ ] Визуализация метрик через Grafana.
- [ ] Централизованное логирование.
- [ ] Нагрузочное тестирование конкурентного бронирования.
