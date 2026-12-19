package com.subasta.infrastructure.config;

import io.jsonwebtoken.Claims;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.sql.Timestamp;
import java.util.List;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

@Component
public class JwtAuthenticationFilter extends OncePerRequestFilter {
  private final JwtTokenService tokens;
  private final org.springframework.jdbc.core.JdbcTemplate jdbc;
  public JwtAuthenticationFilter(JwtTokenService tokens, org.springframework.jdbc.core.JdbcTemplate jdbc) { this.tokens = tokens; this.jdbc=jdbc; }

  @Override protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
      throws ServletException, IOException {
    String authorization = request.getHeader("Authorization");
    if (authorization != null && authorization.startsWith("Bearer ")) {
      try {
        Claims claims = tokens.parse(authorization.substring(7));
        if (!JwtTokenService.ACCESS_TOKEN.equals(claims.get("type", String.class))) {
          unauthorized(response);
          return;
        }
        Integer revoked=jdbc.queryForObject("select count(*) from revoked_session where token_id=? and expires_at>?",Integer.class,claims.getId(),Timestamp.from(java.time.Instant.now()));
        if(revoked!=null&&revoked>0){unauthorized(response);return;}
        Object roleClaims = claims.get("roles");
        java.util.Set<String> roles = new java.util.LinkedHashSet<>();
        if(roleClaims instanceof List<?> claimRoles) claimRoles.stream().filter(String.class::isInstance).map(String.class::cast).forEach(roleName->{try{com.subasta.domain.enums.Role.valueOf(roleName);}catch(IllegalArgumentException e){throw new IllegalArgumentException("Rol de acceso desconocido");}roles.add(roleName);});
        try {
          Integer blocked=jdbc.queryForObject("select count(*) from users where lower(email)=lower(?) and estatus_perfil in ('SUSPENDIDO','ANONIMIZADO')",Integer.class,claims.getSubject());
          if(blocked!=null&&blocked>0){unauthorized(response);return;}
        } catch (RuntimeException ignored) { /* si no se puede verificar estatus, no bloquear token válido */ }
        Integer activeSeller=jdbc.queryForObject("select count(*) from onboarding_application a join users u on u.id=a.user_id where lower(u.email)=lower(?) and a.role='VENDEDOR' and a.status='ACTIVO'",Integer.class,claims.getSubject());
        if(activeSeller!=null&&activeSeller>0) roles.add("VENDEDOR");
        List<SimpleGrantedAuthority> authorities = roles.stream().map(role -> new SimpleGrantedAuthority("ROLE_" + role)).toList();
        var authentication = new UsernamePasswordAuthenticationToken(claims.getSubject(), null, authorities);
        SecurityContextHolder.getContext().setAuthentication(authentication);
      } catch (RuntimeException invalidToken) {
        SecurityContextHolder.clearContext();
        unauthorized(response);
        return;
      }
    }
    chain.doFilter(request, response);
  }

  private void unauthorized(HttpServletResponse response) throws IOException {
    response.setStatus(HttpServletResponse.SC_UNAUTHORIZED);
    response.setContentType("application/json;charset=UTF-8");
    response.getWriter().write("{\"status\":401,\"code\":\"NO_AUTORIZADO\",\"message\":\"El token de acceso no es válido\",\"contextId\":\"\",\"details\":[]}");
  }
}
