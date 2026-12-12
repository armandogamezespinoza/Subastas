FROM maven:3.9.9-eclipse-temurin-21 AS build
WORKDIR /workspace
COPY .mvn .mvn
COPY mvnw pom.xml ./
COPY src src
RUN chmod +x mvnw && ./mvnw -B package
FROM eclipse-temurin:21-jre-alpine
WORKDIR /app
RUN addgroup -S subasta && adduser -S subasta -G subasta && mkdir -p /app/uploads && chown -R subasta:subasta /app
COPY --from=build /workspace/target/subasta-backend-0.1.0-SNAPSHOT.jar app.jar
USER subasta
EXPOSE 8080
ENTRYPOINT ["java", "-jar", "/app/app.jar"]
