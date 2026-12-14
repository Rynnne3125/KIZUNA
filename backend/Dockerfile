# Stage 1: Build JAR
FROM eclipse-temurin:21-jdk-jammy AS builder
WORKDIR /app

COPY gradlew .
COPY gradle ./gradle
COPY build.gradle settings.gradle gradle.properties ./
RUN sed -i '/org.gradle.java.installations.paths/d' gradle.properties || true
RUN sed -i 's/\r$//' gradlew && chmod +x gradlew && ./gradlew dependencies --no-daemon || true

COPY src ./src
RUN ./gradlew test --tests com.kizuna.controller.PlacementAssessmentControllerTest --tests com.kizuna.KizunaApplicationTests bootJar --no-daemon

# Stage 2: Lightweight Runtime (glibc for Netty/gRPC OpenSSL stability)
FROM eclipse-temurin:21-jre-jammy
WORKDIR /app

# Copy JAR from build stage
COPY --from=builder /app/build/libs/*.jar app.jar

EXPOSE 3000

# Limit JVM heap to 512m to fit EC2 micro instances (1GB RAM)
ENTRYPOINT ["java", "-Xms256m", "-Xmx512m", "-jar", "app.jar"]
