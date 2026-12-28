package com.comp3111.library.service;

import com.comp3111.library.exception.AiDisabledException;
import com.comp3111.library.exception.AiUnavailableException;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.*;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestTemplate;
import java.util.List;
import java.util.Map;

@Service
public class QwenService {
    private final RestTemplate http;
    private final ObjectMapper json;
    private final String url, key, model;
    public record Search(List<String> keywords, String stock, int limit) {}

    public QwenService(@Qualifier("externalRestTemplate") RestTemplate http, ObjectMapper json,
                       @Value("${DASHSCOPE_BASE_URL:}") String base,
                       @Value("${DASHSCOPE_API_KEY:}") String key,
                       @Value("${QWEN_MODEL:qwen-plus}") String model) {
        this.http = http;
        this.json = json;
        this.key = key;
        this.url = base.replaceFirst("/+$", "") + "/chat/completions";
        this.model = model;
    }

    public boolean enabled() {
        return !key.isBlank() && url.startsWith("https://") && !model.isBlank();
    }

    // Only the query goes to the model. Inventory, account data and actions stay on the server.
    public Search plan(String query) {
        if (!enabled()) throw new AiDisabledException("千问未配置");
        var schema = Map.of("type", "object", "required", List.of("keywords", "stock", "limit"),
                "properties", Map.of(
                        "keywords", Map.of("type", "array", "items", Map.of("type", "string"),
                                "description", "书名、作者、主题或近义词，最多五个，任一命中即可。不限主题时用空数组"),
                        "stock", Map.of("type", "string", "enum", List.of("any","available","low","out")),
                        "limit", Map.of("type", "integer", "minimum", 1, "maximum", 6)));
        var tool = Map.of("type", "function", "function", Map.of("name", "search_catalog",
                "description", "查询已上架图书。推荐时仅查可借，低库存指余量不超过两册。默认三本。", "parameters", schema));
        var body = Map.of("model", model, "enable_thinking", false, "max_tokens", 300,
                "messages", List.of(Map.of("role", "user", "content", query)), "tools", List.of(tool),
                "tool_choice", Map.of("type", "function", "function", Map.of("name", "search_catalog")));
        var headers = new HttpHeaders();
        headers.setContentType(MediaType.APPLICATION_JSON);
        headers.setBearerAuth(key);
        try {
            var response = http.postForObject(url, new HttpEntity<>(body, headers), JsonNode.class);
            var call = response.path("choices").path(0).path("message").path("tool_calls").path(0).path("function");
            if (!"search_catalog".equals(call.path("name").asText())) throw new IllegalArgumentException();
            var args = json.readValue(call.path("arguments").asText(), Search.class);
            if (args.keywords() == null || args.keywords().size() > 5
                    || args.keywords().stream().anyMatch(s -> s == null || s.isBlank() || s.length() > 80)
                    || !List.of("any","available","low","out").contains(args.stock())
                    || args.limit() < 1 || args.limit() > 6) throw new IllegalArgumentException();
            return args;
        } catch (Exception e) {
            throw new AiUnavailableException("千问暂时不可用，请使用本地检索");
        }
    }
}
