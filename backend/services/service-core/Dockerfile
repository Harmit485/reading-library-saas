# Multi-stage build for service-core. Build context is the backend/ root so the whole
# Gradle monorepo is available; only this service's jar ships in the final image.
# Run: docker build -f services/service-core/Dockerfile -t reading-library/service-core .
FROM eclipse-temurin:21-jdk-jammy AS build
WORKDIR /workspace
COPY . .
RUN --mount=type=cache,target=/root/.gradle ./gradlew --no-daemon :service-core:bootJar

FROM eclipse-temurin:21-jre-jammy AS runtime
WORKDIR /app
# curl backs docker-compose's healthcheck against /actuator/health.
RUN apt-get update && apt-get install -y --no-install-recommends curl \
    && rm -rf /var/lib/apt/lists/*
RUN useradd -r -u 1001 appuser
COPY --from=build /workspace/services/service-core/build/libs/*.jar app.jar
USER appuser
EXPOSE 8081
ENTRYPOINT ["java", "-XX:MaxRAMPercentage=75", "-jar", "/app/app.jar"]
