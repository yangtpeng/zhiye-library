package com.comp3111.library.controller;

import org.springframework.stereotype.Controller;
import org.springframework.web.bind.annotation.GetMapping;

@Controller
public class PortalPageController {
    @GetMapping({"/student", "/author", "/librarian", "/student/login", "/author/login", "/librarian/login"})
    public String index() {
        return "forward:/index.html";
    }
}
