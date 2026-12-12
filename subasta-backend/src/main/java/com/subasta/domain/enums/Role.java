package com.subasta.domain.enums;

import java.util.EnumSet;

public enum Role {
  COMPRADOR, VENDEDOR, CONTROLER, MODERADOR, OPERADOR_SUBASTA, CONTADOR, RESGUARDO, ADMINISTRADOR;

  public static EnumSet<Role> internalRoles() {
    return EnumSet.of(CONTROLER, MODERADOR, OPERADOR_SUBASTA, CONTADOR, RESGUARDO, ADMINISTRADOR);
  }
}
