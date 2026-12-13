package com.subasta.domain;

import com.subasta.domain.enums.Role;
import com.subasta.domain.model.OnboardingApplication;
import com.subasta.domain.valueobject.Clabe;
import com.subasta.domain.valueobject.Curp;
import com.subasta.domain.valueobject.Rfc;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import static org.junit.jupiter.api.Assertions.*;

class OnboardingApplicationTest {
  @Test void sellerMustHaveValidClabeAndDepositIsThreeThousandPesos() {
    var application = OnboardingApplication.seller(UUID.randomUUID(), "VND-0001", "Ana Vela",
        new Rfc("VEAA9001011A5"), new Curp("VEAA900101MDFLNN07"), new Clabe("032180000118359719"));
    application.decide(0, OnboardingApplication.Decision.APROBAR, "000123");
    assertEquals("VND-0001-000123", application.depositReference());
    assertEquals("3000.00", application.depositAmount().toPlainString());
  }

  @Test void optimisticDecisionRejectsStaleEtagAndDepositMustBeReconciled() {
    var application = OnboardingApplication.buyer(UUID.randomUUID(), "CMP-0001", "Luis Duran",
        new Rfc("DULL8501011A6"), new Curp("DULL850101HDFRRS05"));
    application.decide(0, OnboardingApplication.Decision.VERIFICAR, "000456");
    assertThrows(IllegalStateException.class, () -> application.decide(0, OnboardingApplication.Decision.VERIFICAR, "000457"));
    assertEquals("5000.00", application.depositAmount().toPlainString());
    assertThrows(IllegalStateException.class, application::reconcileDeposit);
    application.submitDepositProof("proof-key", "TRACK-123");
    application.reconcileDeposit();
    assertTrue(application.active());
    assertEquals("ACTIVO", application.status().name());
  }
}
