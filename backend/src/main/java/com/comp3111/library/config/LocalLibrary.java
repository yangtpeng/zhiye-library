package com.comp3111.library.config;

import com.comp3111.library.model.Book;
import com.comp3111.library.model.User;
import com.comp3111.library.repository.BookRepository;
import com.comp3111.library.repository.UserRepository;
import java.time.LocalDateTime;
import java.nio.charset.StandardCharsets;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.context.annotation.Profile;
import org.springframework.core.io.ClassPathResource;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

@Component
@Profile("local-library")
public class LocalLibrary implements ApplicationRunner {
    private final UserRepository users;
    private final BookRepository books;
    private final BCryptPasswordEncoder encoder;

    @Value("${LIBRARY_INITIAL_PASSWORD:}")
    private String initialPassword;

    public LocalLibrary(UserRepository users, BookRepository books, BCryptPasswordEncoder encoder) {
        this.users = users;
        this.books = books;
        this.encoder = encoder;
    }

    private User account(String username, String role, String name) {
        User user = new User();
        user.setUsername(username);
        user.setEmail(username + "@library.local");
        user.setFullName(name);
        user.setRole(role);
        user.setPassword(encoder.encode(initialPassword));
        return users.save(user);
    }

    @Override
    @Transactional
    public void run(ApplicationArguments args) throws Exception {
        if (users.count() != 0 || books.count() != 0) return;
        if (initialPassword.length() < 12) throw new IllegalStateException("Local setup password is missing");
        var owner = account("librarian", "LIBRARIAN", "值班馆员");
        account("reader", "STUDENT", "林知远");
        account("writer", "AUTHOR", "陈舟");
        try (var in = new ClassPathResource("local-books.txt").getInputStream()) {
            var now = LocalDateTime.now();
            for (String row : new String(in.readAllBytes(), StandardCharsets.UTF_8).lines().toList()) {
                var fields = row.split("[|]");
                var b = new Book();
                b.setTitle(fields[0]);
                b.setAuthorDisplayName(fields[1]);
                b.setAuthorId(owner.getId());
                b.setGenre(fields[2]);
                b.setQuantity(Integer.parseInt(fields[3]));
                b.setDescription(fields[4]);
                b.setSubmittedDate(now);
                b.setStatus(Book.BookStatus.APPROVED);
                b.setSource(Book.BookSource.LIBRARIAN_MANUAL);
                books.save(b);
                now = now.minusSeconds(1);
            }
        }
    }
}
