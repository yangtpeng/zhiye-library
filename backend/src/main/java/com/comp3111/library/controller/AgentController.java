package com.comp3111.library.controller;

import com.comp3111.library.service.QwenService;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.*;
import javax.validation.Valid;
import javax.validation.constraints.NotBlank;
import javax.validation.constraints.Size;
import java.util.*;

@RestController
@RequestMapping("/api/agent")
public class AgentController {
    private final JdbcTemplate db;
    private final QwenService qwen;
    public AgentController(JdbcTemplate db, QwenService qwen) {
        this.db = db;
        this.qwen = qwen;
    }

    public record Question(@NotBlank @Size(max = 500) String query) {}
    public record TextSelection(@NotBlank @Size(max = 12000) String text) {}

    @PostMapping("/chat")
    public Map<String, Object> chat(@Valid @RequestBody Question question) {
        var search = qwen.plan(question.query());
        String filter = switch (search.stock()) {
            case "available" -> " AND b.quantity > 0";
            case "low" -> " AND b.quantity <= 2";
            case "out" -> " AND b.quantity = 0";
            default -> "";
        };
        List<Object> params = new ArrayList<>(search.keywords());
        if (!params.isEmpty()) {
            String match = "strpos(lower(concat_ws(' ', b.title, coalesce(b.author_display_name, u.full_name), b.genre, b.description, b.isbn)),lower(?)) > 0";
            filter += " AND (" + String.join(" OR ", Collections.nCopies(params.size(), match)) + ")";
        }
        params.add(search.limit());
        var books = db.queryForList("""
                SELECT b.id,b.title,coalesce(b.author_display_name,u.full_name) AS author,b.genre,b.quantity,b.description
                FROM books b JOIN users u ON u.id=b.author_id
                WHERE b.status='APPROVED'
                """ + filter + " ORDER BY b.submitted_date DESC, b.id DESC LIMIT ?", params.toArray());
        return Map.of("books", books, "text", books.isEmpty() ? "当前没有符合条件的书。" :
                "从已上架馆藏中选出 " + books.size() + " 本，库存以查询时为准。");
    }

    @PostMapping("/analyze-text")
    public QwenService.TextAnalysis analyzeText(@Valid @RequestBody TextSelection selection) {
        return qwen.analyzeText(selection.text());
    }
}
