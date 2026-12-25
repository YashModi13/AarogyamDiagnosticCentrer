package com.aarogyam.repo;

import com.aarogyam.model.UiTheme;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface UiThemeRepository extends JpaRepository<UiTheme, String> {
    List<UiTheme> findByActiveTrueOrderByDisplayOrderAscThemeCodeAsc();
    Optional<UiTheme> findByThemeCodeAndActiveTrue(String themeCode);
}
