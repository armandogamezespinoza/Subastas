package com.subasta;

import com.tngtech.archunit.junit.AnalyzeClasses;
import com.tngtech.archunit.junit.ArchTest;
import static com.tngtech.archunit.lang.syntax.ArchRuleDefinition.noClasses;

@AnalyzeClasses(packages = "com.subasta")
class HexagonalArchitectureTest {
  @ArchTest static final com.tngtech.archunit.lang.ArchRule domainMustRemainFrameworkFree = noClasses()
      .that().resideInAPackage("com.subasta.domain..")
      .should().dependOnClassesThat().resideInAnyPackage("org.springframework..", "jakarta.persistence..", "com.fasterxml.jackson..", "com.subasta.infrastructure..");
}
