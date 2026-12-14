package com.subasta.infrastructure.adapter.in.rest;

import org.springframework.http.HttpStatus;

public class ApiException extends RuntimeException {
  private final HttpStatus status;
  private final String code;
  public ApiException(HttpStatus status, String code, String message) { super(userMessage(code, message)); this.status = status; this.code = code; }
  private static String userMessage(String code, String message) {
    if (message != null && !message.matches("[A-Z][A-Z0-9]*(?:_[A-Z0-9]+)+")) return message;
    return switch (code) {
      case "CREDENCIALES_INVALIDAS" -> "El correo electrónico o la contraseña son incorrectos.";
      case "CORREO_NO_VERIFICADO" -> "Aún no has verificado tu correo electrónico. Revisa tu bandeja de entrada para confirmarlo antes de iniciar sesión.";
      case "PERFIL_NO_ACTIVO" -> "Tu solicitud aún está en revisión. Te notificaremos por correo cuando sea aprobada.";
      case "CONFLICTO" -> "Ya existe un registro con estos datos.";
      default -> "No fue posible completar la solicitud. Revisa los datos e inténtalo de nuevo.";
    };
  }
  public HttpStatus getStatus() { return status; }
  public String getCode() { return code; }
}
