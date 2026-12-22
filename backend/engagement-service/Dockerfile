FROM maven:3.9.9-eclipse-temurin-17 AS build
WORKDIR /src
COPY backend/pom.xml ./pom.xml
COPY backend/common-lib ./common-lib
COPY backend/engagement-service ./engagement-service
RUN sed -i '/<module>/ { /common-lib/! { /engagement-service/!d } }' pom.xml && \
    mvn -B package -DskipTests -pl common-lib,engagement-service -am

FROM eclipse-temurin:17-jre-alpine
WORKDIR /app
COPY --from=build /src/engagement-service/target/engagement-service-1.0.0.jar /app/app.jar
EXPOSE 8083
ENTRYPOINT ["java", "-XX:+UseG1GC", "-XX:MaxRAMPercentage=75.0", "-jar", "/app/app.jar"]
