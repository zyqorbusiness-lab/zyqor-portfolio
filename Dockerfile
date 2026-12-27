FROM eclipse-temurin:21-jdk
WORKDIR /app
COPY server server
COPY site site
RUN javac -d out server/Server.java
ENV PORT=8080
EXPOSE 8080
CMD ["java", "-cp", "out", "Server"]
