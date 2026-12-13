package com.aarogyam.web;

import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;

/** Spring Data Pageable supporting arbitrary SQL LIMIT and OFFSET values. */
public class OffsetLimitPageable implements Pageable {
    private final int limit;
    private final long offset;
    private final Sort sort;

    public OffsetLimitPageable(long offset, int limit, Sort sort) {
        if (offset < 0) throw new IllegalArgumentException("Offset must not be less than zero.");
        if (limit < 1) throw new IllegalArgumentException("Limit must not be less than one.");
        this.offset = offset;
        this.limit = limit;
        this.sort = sort != null ? sort : Sort.unsorted();
    }

    public static OffsetLimitPageable of(Integer limit, Long offset, AppProperties props, Sort sort) {
        int def = props != null && props.getDefaultPageSize() > 0 ? props.getDefaultPageSize() : 10;
        int max = props != null && props.getMaxPageSize() > 0 ? props.getMaxPageSize() : 100;
        int safeLimit = limit == null ? def : Math.max(1, Math.min(limit, max));
        long safeOffset = offset == null ? 0L : Math.max(0L, offset);
        return new OffsetLimitPageable(safeOffset, safeLimit, sort);
    }

    @Override public int getPageNumber() { return (int) (offset / limit); }
    @Override public int getPageSize() { return limit; }
    @Override public long getOffset() { return offset; }
    @Override public Sort getSort() { return sort; }
    @Override public Pageable next() { return new OffsetLimitPageable(offset + limit, limit, sort); }
    @Override public Pageable previousOrFirst() { return hasPrevious() ? new OffsetLimitPageable(Math.max(0, offset - limit), limit, sort) : first(); }
    @Override public Pageable first() { return new OffsetLimitPageable(0, limit, sort); }
    @Override public Pageable withPage(int pageNumber) { return new OffsetLimitPageable((long) pageNumber * limit, limit, sort); }
    @Override public boolean hasPrevious() { return offset > 0; }
}
