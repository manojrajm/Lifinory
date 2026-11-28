# ==============================================================================
# LiFNORY Core API - Production Multi-Stage Dockerfile (Java 21 + Spring Boot)
# ==============================================================================
FROM maven:3.9.9-eclipse-temurin-21-alpine AS builder
WORKDIR /workspace

COPY pom.xml .
RUN mvn -B -q dependency:go-offline

COPY src ./src
RUN mvn -B clean package -DskipTests

FROM eclipse-temurin:21-jre-alpine AS runtime
WORKDIR /app

RUN addgroup -S lifnory && adduser -S lifnory -G lifnory
COPY --from=builder /workspace/target/*.jar app.jar
RUN chown -R lifnory:lifnory /app

USER lifnory

EXPOSE 8085

HEALTHCHECK --interval=30s --timeout=5s --start-period=30s --retries=3 \
  CMD wget -qO- http://127.0.0.1:${PORT:-${SERVER_PORT:-8085}}/actuator/health || exit 1

ENV JAVA_OPTS="-Xms160m -Xmx420m -XX:+UseSerialGC"

ENTRYPOINT ["sh", "-c", "exec java $JAVA_OPTS -jar /app/app.jar"]
