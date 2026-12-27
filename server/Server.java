import com.sun.net.httpserver.HttpExchange;
import com.sun.net.httpserver.HttpServer;

import java.io.IOException;
import java.net.InetSocketAddress;
import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardOpenOption;
import java.time.Instant;
import java.util.HashMap;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.Executors;

/**
 * Serves the website and stores contact enquiries. Plain JDK 17+, no libraries.
 * Run from the project folder:  java server/Server.java
 */
public class Server {
    static final Path WEB = Path.of("site").toAbsolutePath().normalize();
    static final Path INBOX = Path.of("data", "inquiries.jsonl");
    static final int MAX_BODY = 8_000;
    static final Map<String, Long> LAST_SENT = new ConcurrentHashMap<>();
    static final Map<String, String> TYPES = Map.ofEntries(
            Map.entry("html", "text/html; charset=utf-8"),
            Map.entry("css", "text/css; charset=utf-8"),
            Map.entry("js", "text/javascript; charset=utf-8"),
            Map.entry("woff2", "font/woff2"),
            Map.entry("mp4", "video/mp4"),
            Map.entry("webp", "image/webp"),
            Map.entry("jpg", "image/jpeg"),
            Map.entry("svg", "image/svg+xml"),
            Map.entry("txt", "text/plain; charset=utf-8"),
            Map.entry("png", "image/png"),
            Map.entry("json", "application/json"),
            Map.entry("glb", "model/gltf-binary"),
            Map.entry("hdr", "application/octet-stream"),
            Map.entry("apk", "application/vnd.android.package-archive"),
            Map.entry("mjs", "text/javascript; charset=utf-8"),
            Map.entry("wasm", "application/wasm"),
            Map.entry("xml", "application/xml"));

    public static void main(String[] args) throws IOException {
        int port = Integer.parseInt(System.getenv().getOrDefault("PORT", "8080"));
        if (!Files.isDirectory(WEB)) {
            System.err.println("Run this from the project folder (the one that contains site/).");
            System.exit(1);
        }
        HttpServer server = HttpServer.create(new InetSocketAddress(port), 0);
        server.createContext("/api/health", ex -> send(ex, 200, "application/json", "{\"ok\":true}"));
        server.createContext("/api/inquiry", Server::inquiry);
        server.createContext("/", Server::file);
        server.setExecutor(Executors.newFixedThreadPool(8));
        server.start();
        System.out.println("Zyqor site running at http://localhost:" + port);
    }

    static void file(HttpExchange ex) throws IOException {
        String method = ex.getRequestMethod();
        if (!method.equals("GET") && !method.equals("HEAD")) {
            send(ex, 405, "text/plain", "Method not allowed");
            return;
        }
        String path = ex.getRequestURI().getPath();
        if (path.endsWith("/")) path += "index.html";
        Path target = WEB.resolve(path.substring(1)).normalize();
        // /lab/dew -> /lab/dew/ so relative links inside the page keep working
        if (target.startsWith(WEB) && Files.isDirectory(target)) {
            ex.getResponseHeaders().set("Location", path + "/");
            ex.sendResponseHeaders(301, -1);
            ex.close();
            return;
        }
        // never serve anything outside site/
        if (!target.startsWith(WEB) || !Files.isRegularFile(target)) {
            send(ex, 404, "text/plain", "Not found");
            return;
        }
        String name = target.getFileName().toString();
        String ext = name.substring(name.lastIndexOf('.') + 1);
        byte[] body = Files.readAllBytes(target);
        ex.getResponseHeaders().set("Content-Type", TYPES.getOrDefault(ext, "application/octet-stream"));
        ex.getResponseHeaders().set("X-Content-Type-Options", "nosniff");
        ex.getResponseHeaders().set("Cache-Control", ext.equals("woff2") ? "max-age=31536000" : "no-cache");
        ex.getResponseHeaders().set("Accept-Ranges", "bytes");

        // browsers ask for parts of a video ("Range: bytes=0-"), Safari insists on it
        int from = 0, to = body.length - 1, status = 200;
        String range = ex.getRequestHeaders().getFirst("Range");
        if (range != null && range.matches("bytes=\\d{1,9}-\\d{0,9}")) {
            String[] ends = range.substring(6).split("-", -1);
            int start = Integer.parseInt(ends[0]);
            int stop = ends[1].isEmpty() ? body.length - 1 : Math.min(Integer.parseInt(ends[1]), body.length - 1);
            if (start <= stop) {
                from = start;
                to = stop;
                status = 206;
                ex.getResponseHeaders().set("Content-Range", "bytes " + from + "-" + to + "/" + body.length);
            }
        }
        int length = to - from + 1;
        ex.sendResponseHeaders(status, method.equals("HEAD") ? -1 : length);
        if (!method.equals("HEAD")) ex.getResponseBody().write(body, from, length);
        ex.close();
    }

    static void inquiry(HttpExchange ex) throws IOException {
        if (!ex.getRequestMethod().equals("POST")) {
            send(ex, 405, "application/json", "{\"saved\":false}");
            return;
        }
        byte[] raw = ex.getRequestBody().readNBytes(MAX_BODY + 1);
        if (raw.length > MAX_BODY) {
            send(ex, 413, "application/json", "{\"saved\":false}");
            return;
        }
        Map<String, String> form = parse(new String(raw, StandardCharsets.UTF_8));
        String name = form.getOrDefault("name", "").strip();
        String reply = form.getOrDefault("reply", "").strip();
        String message = form.getOrDefault("message", "").strip();
        if (name.isEmpty() || reply.isEmpty() || message.isEmpty()) {
            send(ex, 400, "application/json", "{\"saved\":false}");
            return;
        }
        // one enquiry per visitor every 20 seconds
        String ip = ex.getRemoteAddress().getAddress().getHostAddress();
        long now = System.currentTimeMillis();
        Long before = LAST_SENT.put(ip, now);
        if (before != null && now - before < 20_000) {
            send(ex, 429, "application/json", "{\"saved\":false}");
            return;
        }
        String line = "{\"time\":" + json(Instant.now().toString()) + ",\"name\":" + json(name)
                + ",\"reply\":" + json(reply) + ",\"kind\":" + json(form.getOrDefault("kind", ""))
                + ",\"message\":" + json(message) + "}\n";
        synchronized (Server.class) {
            Files.createDirectories(INBOX.getParent());
            Files.writeString(INBOX, line, StandardOpenOption.CREATE, StandardOpenOption.APPEND);
        }
        send(ex, 200, "application/json", "{\"saved\":true}");
    }

    static Map<String, String> parse(String body) {
        Map<String, String> map = new HashMap<>();
        for (String pair : body.split("&")) {
            int eq = pair.indexOf('=');
            if (eq < 1) continue;
            try {
                map.put(URLDecoder.decode(pair.substring(0, eq), StandardCharsets.UTF_8),
                        URLDecoder.decode(pair.substring(eq + 1), StandardCharsets.UTF_8));
            } catch (IllegalArgumentException ignored) {
                // skip badly encoded fields
            }
        }
        return map;
    }

    static String json(String s) {
        StringBuilder out = new StringBuilder("\"");
        for (char c : s.toCharArray()) {
            if (c == '"' || c == '\\') out.append('\\').append(c);
            else if (c < 0x20) out.append(String.format("\\u%04x", (int) c));
            else out.append(c);
        }
        return out.append('"').toString();
    }

    static void send(HttpExchange ex, int status, String type, String text) throws IOException {
        byte[] body = text.getBytes(StandardCharsets.UTF_8);
        ex.getResponseHeaders().set("Content-Type", type);
        ex.sendResponseHeaders(status, body.length);
        ex.getResponseBody().write(body);
        ex.close();
    }
}
