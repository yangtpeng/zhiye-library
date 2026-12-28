package com.comp3111.library.service;

import com.comp3111.library.exception.AiUnavailableException;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.RestTemplate;
import java.util.*;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.*;
import static org.springframework.test.web.client.response.MockRestResponseCreators.*;
import static org.assertj.core.api.Assertions.*;

class QwenServiceTest {
    @Test
    void acceptsOnlyBoundedSearchCalls() throws Exception {
        var client = new RestTemplate();
        var mock = MockRestServiceServer.bindTo(client).build();
        var mapper = new ObjectMapper();
        var qwen = new QwenService(client, mapper, "https://test.invalid/v1/", "test", "qwen-plus");
        for (String name : List.of("search_catalog", "borrow")) {
            var function = Map.of("name", name, "arguments", mapper.writeValueAsString(
                    new QwenService.Search(List.of("计算机"), "available", 2)));
            var reply = Map.of("choices", List.of(Map.of("message", Map.of("tool_calls", List.of(Map.of("function", function))))));
            mock.expect(requestTo("https://test.invalid/v1/chat/completions"))
                .andExpect(header("Authorization", "Bearer test"))
                .andExpect(jsonPath("$.tools[0].function.name").value("search_catalog"))
                .andRespond(withSuccess(mapper.writeValueAsString(reply), MediaType.APPLICATION_JSON));
        }
        assertThat(qwen.plan("计算机")).isEqualTo(new QwenService.Search(List.of("计算机"), "available", 2));
        assertThatThrownBy(() -> qwen.plan("借书")).isInstanceOf(AiUnavailableException.class);
        mock.verify();
    }
}
