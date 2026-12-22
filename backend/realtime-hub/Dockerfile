FROM maven:3.9.9-eclipse-temurin-17 AS build
WORKDIR /src
COPY backend/pom.xml ./pom.xml
COPY backend/common-lib ./common-lib
COPY backend/realtime-hub ./realtime-hub
RUN sed -i '/<module>/ { /common-lib/! { /realtime-hub/!d } }' pom.xml && \
    mvn -B package -DskipTests -pl common-lib,realtime-hub -am

FROM eclipse-temurin:17-jre-alpine
WORKDIR /app
COPY --from=build /src/realtime-hub/target/realtime-hub-1.0.0.jar /app/app.jar
EXPOSE 8085
ENTRYPOINT ["java", "-XX:+UseG1GC", "-XX:MaxRAMPercentage=75.0", "-jar", "/app/app.jar"]
