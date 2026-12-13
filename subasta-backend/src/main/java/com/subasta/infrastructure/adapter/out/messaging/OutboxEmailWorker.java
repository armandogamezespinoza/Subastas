package com.subasta.infrastructure.adapter.out.messaging;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.subasta.infrastructure.adapter.out.persistence.entity.OutboxEventEntity;
import com.subasta.infrastructure.adapter.out.persistence.repository.OutboxEventJpaRepository;
import com.subasta.infrastructure.config.OtpCodeCipher;
import java.time.Instant;
import java.util.Map;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

@Component
public class OutboxEmailWorker {
  private final OutboxEventJpaRepository outbox;
  private final JavaMailSender mailSender;
  private final ObjectMapper mapper;
  private final OtpCodeCipher cipher;
  private final String from;
  public OutboxEmailWorker(OutboxEventJpaRepository outbox, JavaMailSender mailSender, ObjectMapper mapper,
      OtpCodeCipher cipher, @Value("${app.mail-from:no-reply@subasta.local}") String from) {
    this.outbox=outbox; this.mailSender=mailSender; this.mapper=mapper; this.cipher=cipher; this.from=from;
  }

  @Scheduled(fixedDelayString = "${app.outbox.poll-ms:3000}")
  @Transactional
  public void deliverPendingMessages() {
    for (OutboxEventEntity event : outbox.findPendingForUpdate(Instant.now(), org.springframework.data.domain.PageRequest.of(0, 50))) {
      try {
        JsonNode data = mapper.readTree(event.getPayload());
        SimpleMailMessage message = new SimpleMailMessage();
        message.setFrom(from);
        message.setTo(data.path("to").asText());
        if ("OTP_REQUESTED".equals(event.getEventType())) {
          message.setSubject("Tu código de verificación SUBASTA");
          message.setText("Tu código de verificación es " + cipher.decrypt(data.path("encryptedCode").asText()) + ". Vence en 10 minutos.");
        } else if ("DEPOSIT_INSTRUCTIONS".equals(event.getEventType())) {
          message.setSubject("Instrucciones para tu depósito de garantía SUBASTA");
          message.setText("Expediente " + data.path("folio").asText() + ". Referencia SPEI: " + data.path("reference").asText() + ". Importe: $" + data.path("amount").asText() + " MXN.");
        } else if ("APPLICATION_DECISION".equals(event.getEventType())) {
          String folio=data.path("folio").asText();
          String name=data.path("legalName").asText();
          String decision=data.path("decision").asText();
          String reason=data.path("reason").asText();
          switch(decision) {
            case "APROBADO", "VERIFICADO" -> {
              message.setSubject("Expediente aprobado · " + folio + " | SUBASTA");
              message.setText("Hola " + name + ",\n\nTu expediente " + folio + " fue " + ("APROBADO".equals(decision)?"aprobado":"verificado") + ". Para activar tu cuenta, realiza el depósito de garantía de $" + data.path("depositAmount").asText() + " MXN mediante SPEI con la referencia " + data.path("depositReference").asText() + ".\n\nEquipo SUBASTA");
            }
            case "DEVUELTO_POR_DATOS_FALTANTES" -> {
              message.setSubject("Correcciones requeridas · expediente " + folio + " | SUBASTA");
              message.setText("Hola " + name + ",\n\nTu expediente " + folio + " requiere correcciones antes de continuar. Motivo indicado por revisión: " + reason + "\n\nIngresa a tu cuenta para actualizar la información o los documentos.\n\nEquipo SUBASTA");
            }
            case "RECHAZADO" -> {
              message.setSubject("Resolución de expediente " + folio + " | SUBASTA");
              message.setText("Hola " + name + ",\n\nTu expediente " + folio + " fue rechazado. Motivo indicado por revisión: " + reason + "\n\nSi tienes dudas, contacta al equipo de SUBASTA.\n\nEquipo SUBASTA");
            }
            default -> { event.markProcessed(Instant.now()); continue; }
          }
        } else {
          event.markProcessed(Instant.now());
          continue;
        }
        mailSender.send(message);
        event.markProcessed(Instant.now());
      } catch (Exception failure) {
        long delay = Math.min(3600, 1L << Math.min(event.getAttempts() + 1, 11));
        event.retryAt(Instant.now().plusSeconds(delay));
      }
    }
  }
}
