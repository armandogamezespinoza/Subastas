package com.subasta.infrastructure.adapter.in.rest;

import jakarta.validation.ConstraintViolationException;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;

@RestControllerAdvice
public class GlobalExceptionHandler {
  @ExceptionHandler(ApiException.class)
  ResponseEntity<Map<String, Object>> handle(ApiException exception) {
    return response(exception.getStatus(), exception.getCode(), exception.getMessage(), List.of());
  }

  @ExceptionHandler(DataIntegrityViolationException.class)
  ResponseEntity<Map<String, Object>> handleDuplicate(DataIntegrityViolationException exception) {
    return response(HttpStatus.CONFLICT, "CONFLICTO", "El registro ya existe o viola una restricción de integridad", List.of());
  }

  @ExceptionHandler(MethodArgumentNotValidException.class)
  ResponseEntity<Map<String, Object>> handleValidation(MethodArgumentNotValidException exception) {
    List<Map<String, Object>> details = exception.getBindingResult().getFieldErrors().stream()
        .map(error -> Map.<String, Object>of("field", error.getField(), "constraint", error.getDefaultMessage(),
            "rejectedValue", String.valueOf(error.getRejectedValue()))).toList();
    return response(HttpStatus.UNPROCESSABLE_ENTITY, "VALIDACION_INVALIDA", "Revisa los datos enviados", details);
  }

  @ExceptionHandler({HttpMessageNotReadableException.class, ConstraintViolationException.class, IllegalArgumentException.class})
  ResponseEntity<Map<String, Object>> handleMalformedRequest(Exception exception) {
    return response(HttpStatus.UNPROCESSABLE_ENTITY, "SOLICITUD_INVALIDA", "La solicitud contiene datos inválidos", List.of());
  }

  @ExceptionHandler(IllegalStateException.class)
  ResponseEntity<Map<String, Object>> handleBusinessState(IllegalStateException exception) {
    return response(HttpStatus.UNPROCESSABLE_ENTITY, "BUSINESS_RULE_VIOLATION", exception.getMessage(), List.of());
  }

  private ResponseEntity<Map<String, Object>> response(HttpStatus status, String code, String message, List<?> details) {
    return ResponseEntity.status(status).body(Map.of("status", status.value(), "code", code, "message", message,
        "contextId", UUID.randomUUID().toString(), "details", details));
  }
}
