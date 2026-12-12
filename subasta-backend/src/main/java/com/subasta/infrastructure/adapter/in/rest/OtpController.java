package com.subasta.infrastructure.adapter.in.rest;

import com.subasta.application.service.OtpApplicationService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/auth/otp")
public class OtpController {
  private final OtpApplicationService otp;
  public OtpController(OtpApplicationService otp) { this.otp = otp; }

  @PostMapping("/send")
  public ResponseEntity<MessageResponse> send(@Valid @RequestBody SendOtpRequest request) {
    otp.send(request.email(), request.proposito());
    return ResponseEntity.accepted().body(new MessageResponse("Si la solicitud es válida, enviaremos un código al correo indicado"));
  }

  @PostMapping("/verify")
  public VerifyOtpResponse verify(@Valid @RequestBody VerifyOtpRequest request) {
    return new VerifyOtpResponse(otp.verify(request.email(), request.code()), 600);
  }

  public record SendOtpRequest(@NotBlank @Email String email, @NotBlank String proposito) {}
  public record VerifyOtpRequest(@NotBlank @Email String email, @NotBlank @Pattern(regexp = "[0-9]{6}") String code) {}
  public record MessageResponse(String message) {}
  public record VerifyOtpResponse(String verifiedEmailToken, long expiresInSeconds) {}
}
