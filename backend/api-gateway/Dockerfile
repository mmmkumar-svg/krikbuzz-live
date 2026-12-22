FROM maven:3.9.9-eclipse-temurin-17 AS build
WORKDIR /src
COPY backend/pom.xml ./pom.xml
COPY backend/common-lib ./common-lib
COPY backend/api-gateway ./api-gateway
RUN sed -i '/<module>/ { /common-lib/! { /api-gateway/!d } }' pom.xml && \
    mvn -B package -DskipTests -pl common-lib,api-gateway -am

FROM eclipse-temurin:17-jre-alpine
WORKDIR /app
COPY --from=build /src/api-gateway/target/api-gateway-1.0.0.jar /app/app.jar
EXPOSE 8080
ENTRYPOINT ["java", "-XX:+UseG1GC", "-XX:MaxRAMPercentage=75.0", "-jar", "/app/app.jar"]
