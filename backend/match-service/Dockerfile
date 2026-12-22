FROM maven:3.9.9-eclipse-temurin-17 AS build
WORKDIR /src
COPY backend/pom.xml ./pom.xml
COPY backend/common-lib ./common-lib
COPY backend/match-service ./match-service
RUN sed -i '/<module>/ { /common-lib/! { /match-service/!d } }' pom.xml && \
    mvn -B package -DskipTests -pl common-lib,match-service -am

FROM eclipse-temurin:17-jre-alpine
WORKDIR /app
COPY --from=build /src/match-service/target/match-service-1.0.0.jar /app/app.jar
EXPOSE 8082
ENTRYPOINT ["java", "-XX:+UseG1GC", "-XX:MaxRAMPercentage=75.0", "-jar", "/app/app.jar"]
