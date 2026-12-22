FROM maven:3.9.9-eclipse-temurin-17 AS build
WORKDIR /src
COPY backend/pom.xml ./pom.xml
COPY backend/common-lib ./common-lib
COPY backend/ai-service ./ai-service
RUN sed -i '/<module>/ { /common-lib/! { /ai-service/!d } }' pom.xml && \
    mvn -B package -DskipTests -pl common-lib,ai-service -am

FROM eclipse-temurin:17-jre-alpine
WORKDIR /app
COPY --from=build /src/ai-service/target/ai-service-1.0.0.jar /app/app.jar
EXPOSE 8084
ENTRYPOINT ["java", "-XX:+UseG1GC", "-XX:MaxRAMPercentage=75.0", "-jar", "/app/app.jar"]
