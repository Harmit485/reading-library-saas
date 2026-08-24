# Multi-stage build for the API gateway. Build context is the backend/ root so
# the whole Gradle monorepo is available; only the gateway jar ships in the final
# image. Run: docker build -f services/gateway/Dockerfile -t reading-library/gateway .
FROM eclipse-temurin:21-jdk-jammy AS build
WORKDIR /workspace
COPY . .
RUN --mount=type=cache,target=/root/.gradle ./gradlew --no-daemon :gateway:bootJar

FROM eclipse-temurin:21-jre-jammy AS runtime
WORKDIR /app
# curl backs docker-compose's healthcheck against /actuator/health.
RUN apt-get update && apt-get install -y --no-install-recommends curl \
    && rm -rf /var/lib/apt/lists/*
RUN useradd -r -u 1001 appuser
COPY --from=build /workspace/services/gateway/build/libs/*.jar app.jar
USER appuser
EXPOSE 8080
ENTRYPOINT ["java", "-XX:MaxRAMPercentage=75", "-jar", "/app/app.jar"]
