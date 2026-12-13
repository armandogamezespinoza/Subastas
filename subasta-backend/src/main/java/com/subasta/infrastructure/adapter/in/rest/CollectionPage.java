package com.subasta.infrastructure.adapter.in.rest;

import java.util.List;

public record CollectionPage<T>(List<T> entities, int pageSize, int pageNumber, int total, int pageCount,
    String firstUri, String nextUri, String lastUri) {
  public static <T> CollectionPage<T> of(List<T> source, int requestedPage, int requestedSize, String path) {
    int pageSize = Math.clamp(requestedSize, 1, 100);
    int pageNumber = Math.max(requestedPage, 1);
    int total = source.size();
    int pageCount = (int) Math.ceil((double) total / pageSize);
    int from = Math.min((pageNumber - 1) * pageSize, total);
    int to = Math.min(from + pageSize, total);
    String first = uri(path, 1, pageSize);
    String next = pageNumber < pageCount ? uri(path, pageNumber + 1, pageSize) : null;
    String last = uri(path, pageCount, pageSize);
    return new CollectionPage<>(List.copyOf(source.subList(from, to)), pageSize, pageNumber, total, pageCount, first, next, last);
  }
  private static String uri(String path, int page, int size) { return path + "?pageNumber=" + page + "&pageSize=" + size; }
}
