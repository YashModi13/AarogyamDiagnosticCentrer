package com.aarogyam.web;

import java.util.List;
import java.util.Map;
import org.springframework.data.domain.Page;

/** Standard limit/offset response wrapper for Admin UI tables. */
public record PagedResult<T>(
        List<T> items,
        long total,
        int limit,
        long offset,
        boolean hasMore,
        Map<String, Object> summary) {

    public static <T> PagedResult<T> from(Page<T> page, int limit, long offset) {
        return new PagedResult<>(
                page.getContent(),
                page.getTotalElements(),
                limit,
                offset,
                offset + page.getContent().size() < page.getTotalElements(),
                Map.of());
    }

    public static <T> PagedResult<T> from(Page<T> page, int limit, long offset, Map<String, Object> summary) {
        return new PagedResult<>(
                page.getContent(),
                page.getTotalElements(),
                limit,
                offset,
                offset + page.getContent().size() < page.getTotalElements(),
                summary != null ? summary : Map.of());
    }
}
