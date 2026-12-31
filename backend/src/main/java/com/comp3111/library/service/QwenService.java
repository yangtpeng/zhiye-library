package com.comp3111.library.service;

import com.comp3111.library.exception.AiDisabledException;
import com.comp3111.library.exception.AiUnavailableException;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.text.PDFTextStripper;
import org.apache.poi.xwpf.usermodel.XWPFDocument;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.core.env.Environment;
import org.springframework.http.HttpEntity;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClientException;
import org.springframework.web.client.RestTemplate;
import org.springframework.web.multipart.MultipartFile;

import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;

/** Single Qwen gateway for user-facing AI features. */
@Service
public class QwenService {
    private static final int MAX_SENTIMENT_BATCH = 50;
    private static final int MAX_ANALYSIS_TEXT = 12000;

    private final RestTemplate http;
    private final ObjectMapper json;
    private final String url;
    private final String key;
    private final String model;

    public record Search(List<String> keywords, String stock, int limit) {}
    public record TextAnalysis(String summary, List<String> keywords, String interpretation) {}

    @Autowired
    public QwenService(@Qualifier("externalRestTemplate") RestTemplate http,
                       ObjectMapper json,
                       Environment environment) {
        this(http, json,
                firstNonBlank(environment.getProperty("dashscope.api.base-url"),
                        environment.getProperty("DASHSCOPE_BASE_URL"),
                        "https://dashscope.aliyuncs.com/compatible-mode/v1"),
                firstNonBlank(environment.getProperty("dashscope.api.key"),
                        environment.getProperty("DASHSCOPE_API_KEY"), ""),
                firstNonBlank(environment.getProperty("dashscope.api.model"),
                        environment.getProperty("QWEN_MODEL"), "qwen-plus"));
    }

    public QwenService(RestTemplate http, ObjectMapper json, String base, String key, String model) {
        this.http = http;
        this.json = json;
        this.key = key == null ? "" : key.trim();
        String normalizedBase = base == null ? "" : base.trim().replaceFirst("/+$", "");
        this.url = normalizedBase + "/chat/completions";
        this.model = model == null ? "" : model.trim();
    }

    public boolean enabled() {
        return !key.isBlank() && url.startsWith("https://") && !model.isBlank();
    }

    public Search plan(String query) {
        requireEnabled();
        var schema = Map.of("type", "object", "required", List.of("keywords", "stock", "limit"),
                "properties", Map.of(
                        "keywords", Map.of("type", "array", "items", Map.of("type", "string"),
                                "description", "书名、作者、主题或近义词，最多五个，任一命中即可。不限主题时用空数组"),
                        "stock", Map.of("type", "string", "enum", List.of("any", "available", "low", "out")),
                        "limit", Map.of("type", "integer", "minimum", 1, "maximum", 6)));
        var tool = Map.of("type", "function", "function", Map.of("name", "search_catalog",
                "description", "查询已上架图书。推荐时仅查可借，低库存指余量不超过两册。默认三本。",
                "parameters", schema));
        var body = chatBody(query, 300, 0.1);
        body.put("tools", List.of(tool));
        body.put("tool_choice", Map.of("type", "function", "function", Map.of("name", "search_catalog")));
        try {
            JsonNode response = post(body);
            JsonNode call = response.path("choices").path(0).path("message").path("tool_calls").path(0).path("function");
            if (!"search_catalog".equals(call.path("name").asText())) throw new IllegalArgumentException();
            Search result = json.readValue(call.path("arguments").asText(), Search.class);
            validateSearch(result);
            return result;
        } catch (AiDisabledException e) {
            throw e;
        } catch (Exception e) {
            throw new AiUnavailableException("千问暂时不可用，请使用本地检索");
        }
    }

    public String generateBookSummary(String title, List<String> genres, String style) {
        return generateBookSummary(title, genres, style, null);
    }

    public String generateBookSummary(String title, List<String> genres, String style, MultipartFile file) {
        requireEnabled();
        String source = extractText(file);
        String genreText = genres == null || genres.isEmpty() ? "综合类" : String.join("、", genres);
        String normalizedStyle = style == null ? "medium" : style.toLowerCase(Locale.ROOT).trim();
        String length = switch (normalizedStyle) {
            case "short" -> "控制在 40 到 80 字";
            case "detailed" -> "控制在 300 到 500 字";
            default -> "控制在 150 到 250 字";
        };
        String sourceRule = source == null || source.isBlank()
                ? "仅根据书名和分类生成，避免编造具体人物、情节和出版信息。"
                : "以下文件节选是主要依据，不要编造节选中没有的情节：\n" + truncate(source, MAX_ANALYSIS_TEXT);
        String prompt = "你是图书馆目录编辑，请用专业中文写一段图书简介。\n书名：" + safe(title)
                + "\n分类：" + genreText + "\n" + sourceRule + "\n" + length
                + "。使用第三人称，直接输出简介正文，不要标题、免责声明或开场白。";
        return complete(prompt, normalizedStyle.equals("detailed") ? 900 : 500, 0.45).trim();
    }

    public TextAnalysis analyzeText(String text) {
        requireEnabled();
        String source = truncate(text == null ? "" : text.trim(), MAX_ANALYSIS_TEXT);
        if (source.isBlank()) throw new IllegalArgumentException("选中文本不能为空");
        String prompt = "请分析以下选中文本，只返回 JSON，不要 Markdown。格式："
                + "{\"summary\":\"一句话摘要\",\"keywords\":[\"关键词1\"],\"interpretation\":\"通俗解读\"}"
                + "。摘要不超过80字，关键词最多6个，解读不超过180字，不要补充原文没有的事实。\n选中文本：\n" + source;
        try {
            JsonNode node = parseJson(complete(prompt, 500, 0.2));
            String summary = node.path("summary").asText("").trim();
            String interpretation = node.path("interpretation").asText("").trim();
            List<String> keywords = new ArrayList<>();
            node.path("keywords").forEach(item -> {
                String keyword = item.asText("").trim();
                if (!keyword.isBlank() && keywords.size() < 6) keywords.add(keyword);
            });
            if (summary.isBlank() || interpretation.isBlank()) throw new IllegalArgumentException();
            return new TextAnalysis(summary, keywords, interpretation);
        } catch (AiDisabledException e) {
            throw e;
        } catch (Exception e) {
            throw new AiUnavailableException("选中文本分析失败，请稍后重试");
        }
    }

    public Map<Long, String> analyzeSentimentBatch(List<Map<String, Object>> reviewData) {
        requireEnabled();
        if (reviewData == null || reviewData.isEmpty()) return Collections.emptyMap();
        List<Map<String, Object>> reviews = reviewData.subList(0, Math.min(reviewData.size(), MAX_SENTIMENT_BATCH));
        StringBuilder prompt = new StringBuilder("请判断每条图书评论的情感，只返回 JSON 数组。格式：[{\"id\":1,\"sentiment\":\"POSITIVE\"}]。情感只能是 POSITIVE、NEUTRAL、NEGATIVE。没有文字时按评分判断。\n");
        reviews.forEach(review -> prompt.append("id=").append(number(review.get("id")))
                .append(" rating=").append(number(review.get("rating")))
                .append(" text=\"").append(safe(review.get("text"))).append("\"\n"));
        try {
            JsonNode array = parseJson(complete(prompt.toString(), 1200, 0.1));
            Map<Long, String> result = new LinkedHashMap<>();
            array.forEach(item -> {
                long id = item.path("id").asLong(-1);
                String sentiment = item.path("sentiment").asText("NEUTRAL").toUpperCase(Locale.ROOT).trim();
                if (id > 0) result.put(id, List.of("POSITIVE", "NEUTRAL", "NEGATIVE").contains(sentiment) ? sentiment : "NEUTRAL");
            });
            return result;
        } catch (AiDisabledException e) {
            throw e;
        } catch (Exception e) {
            throw new AiUnavailableException("评论情感分析失败，请稍后重试");
        }
    }

    public Map<Long, String> explainRecommendations(List<Map<String, Object>> candidates,
                                                    Map<String, Long> preferredGenres) {
        requireEnabled();
        if (candidates == null || candidates.isEmpty()) return Collections.emptyMap();
        try {
            String prompt = "你是图书馆推荐助手。根据用户偏好的分类和候选馆藏，为每本候选书写一句个性化推荐理由。"
                    + "只返回 JSON 数组，格式为 [{\"bookId\":1,\"reason\":\"推荐理由\"}]。"
                    + "只能使用候选书的 id，每条理由不超过36个中文字符。\n用户偏好分类："
                    + safe(preferredGenres) + "\n候选馆藏：" + json.writeValueAsString(candidates);
            JsonNode array = parseJson(complete(prompt, 600, 0.35));
            Map<Long, String> result = new LinkedHashMap<>();
            array.forEach(item -> {
                long id = item.path("bookId").asLong(-1);
                String reason = item.path("reason").asText("").trim();
                if (id > 0 && !reason.isBlank()) result.put(id, reason);
            });
            return result;
        } catch (AiDisabledException e) {
            throw e;
        } catch (Exception e) {
            throw new AiUnavailableException("推荐解释生成失败");
        }
    }

    private String complete(String prompt, int maxTokens, double temperature) {
        JsonNode response = post(chatBody(prompt, maxTokens, temperature));
        String content = response.path("choices").path(0).path("message").path("content").asText("").trim();
        if (content.isBlank()) throw new AiUnavailableException("千问返回了空内容");
        return content;
    }

    private Map<String, Object> chatBody(String prompt, int maxTokens, double temperature) {
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("model", model);
        body.put("enable_thinking", false);
        body.put("max_tokens", maxTokens);
        body.put("temperature", temperature);
        body.put("messages", List.of(Map.of("role", "user", "content", prompt)));
        return body;
    }

    private JsonNode post(Map<String, Object> body) {
        requireEnabled();
        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.APPLICATION_JSON);
        headers.setBearerAuth(key);
        try {
            JsonNode response = http.postForObject(url, new HttpEntity<>(body, headers), JsonNode.class);
            if (response == null) throw new AiUnavailableException("千问返回为空");
            return response;
        } catch (AiUnavailableException e) {
            throw e;
        } catch (RestClientException e) {
            throw new AiUnavailableException("千问服务暂时不可用");
        }
    }

    private void requireEnabled() {
        if (!enabled()) throw new AiDisabledException("千问未配置，请设置 DASHSCOPE_API_KEY");
    }

    private void validateSearch(Search result) {
        if (result == null || result.keywords() == null || result.keywords().size() > 5
                || result.keywords().stream().anyMatch(s -> s == null || s.isBlank() || s.length() > 80)
                || !List.of("any", "available", "low", "out").contains(result.stock())
                || result.limit() < 1 || result.limit() > 6) throw new IllegalArgumentException();
    }

    private JsonNode parseJson(String value) throws Exception {
        String cleaned = value.replace("\\u0060\\u0060\\u0060json", "").replace("\\u0060\\u0060\\u0060", "").trim();
        int objectStart = cleaned.indexOf('{');
        int arrayStart = cleaned.indexOf('[');
        int start = objectStart < 0 ? arrayStart : arrayStart < 0 ? objectStart : Math.min(objectStart, arrayStart);
        if (start < 0) throw new IllegalArgumentException("JSON not found");
        int end = Math.max(cleaned.lastIndexOf('}'), cleaned.lastIndexOf(']'));
        if (end <= start) throw new IllegalArgumentException("Invalid JSON");
        return json.readTree(cleaned.substring(start, end + 1));
    }

    private String extractText(MultipartFile file) {
        if (file == null || file.isEmpty()) return null;
        String name = file.getOriginalFilename() == null ? "" : file.getOriginalFilename().toLowerCase(Locale.ROOT);
        String type = file.getContentType() == null ? "" : file.getContentType().toLowerCase(Locale.ROOT);
        try {
            if (type.contains("pdf") || name.endsWith(".pdf")) {
                try (PDDocument document = PDDocument.load(file.getInputStream())) {
                    return new PDFTextStripper().getText(document);
                }
            }
            if (type.contains("wordprocessingml") || name.endsWith(".docx")) {
                try (InputStream input = file.getInputStream(); XWPFDocument document = new XWPFDocument(input)) {
                    StringBuilder text = new StringBuilder();
                    document.getParagraphs().forEach(paragraph -> text.append(paragraph.getText()).append('\n'));
                    return text.toString();
                }
            }
            return new String(file.getBytes(), StandardCharsets.UTF_8);
        } catch (Exception e) {
            return null;
        }
    }

    private String truncate(String value, int max) {
        return value == null || value.length() <= max ? value : value.substring(0, max);
    }

    private String safe(Object value) {
        return value == null ? "" : String.valueOf(value).replace('"', '\'').replace('\n', ' ');
    }

    private String number(Object value) {
        return value instanceof Number ? value.toString() : "0";
    }

    private static String firstNonBlank(String first, String second, String fallback) {
        if (first != null && !first.isBlank()) return first;
        if (second != null && !second.isBlank()) return second;
        return fallback;
    }
}
