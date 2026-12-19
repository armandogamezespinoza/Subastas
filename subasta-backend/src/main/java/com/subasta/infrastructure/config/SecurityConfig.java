package com.subasta.infrastructure.config;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;

@Configuration
public class SecurityConfig {
  @Bean PasswordEncoder passwordEncoder() { return new BCryptPasswordEncoder(12); }
  @Bean SecurityFilterChain securityFilterChain(HttpSecurity http, JwtAuthenticationFilter jwtFilter) throws Exception {
    return http.csrf(csrf -> csrf.disable())
        .sessionManagement(session -> session.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
        .authorizeHttpRequests(auth -> auth
            .requestMatchers(HttpMethod.DELETE, "/api/v1/auth/tokens/current").authenticated()
            .requestMatchers("/api/v1/health", "/api/v1/auth/otp/**", "/api/v1/auth/tokens", "/api/v1/auth/password-resets", "/api/v1/webhooks/**").permitAll()
            .requestMatchers(HttpMethod.GET, "/api/v1/auctions/*/events/stream", "/api/v1/lots/*/bids").authenticated()
            .requestMatchers(HttpMethod.GET, "/api/v1/catalogs/tax-regimes", "/api/v1/auctions", "/api/v1/auctions/*", "/api/v1/lots", "/api/v1/lots/*").permitAll()
            .requestMatchers(HttpMethod.GET, "/api/v1/catalogs/vehicles").authenticated()
            .requestMatchers("/api/v1/admin/**").hasRole("ADMINISTRADOR")
            .requestMatchers(HttpMethod.GET, "/api/v1/users/me").authenticated()
            .requestMatchers("/api/v1/users/me/**").authenticated()
            .requestMatchers("/api/v1/users/**").hasRole("ADMINISTRADOR")
            .requestMatchers(HttpMethod.POST, "/api/v1/onboarding/buyers", "/api/v1/onboarding/sellers").permitAll()
            .requestMatchers("/api/v1/onboarding/**").hasAnyRole("COMPRADOR", "VENDEDOR")
            .requestMatchers("/api/v1/reviews/documents/*/content").authenticated()
            .requestMatchers("/api/v1/reviews/**").hasAnyRole("CONTROLER", "MODERADOR", "CONTADOR", "ADMINISTRADOR")
            .requestMatchers("/api/v1/vehicles/**").hasAnyRole("VENDEDOR", "CONTROLER", "MODERADOR", "ADMINISTRADOR")
            .requestMatchers(HttpMethod.GET, "/api/v1/auctions/**", "/api/v1/lots/**").permitAll()
            .requestMatchers("/api/v1/auctions/**").hasAnyRole("OPERADOR_SUBASTA", "ADMINISTRADOR")
            .requestMatchers(HttpMethod.POST, "/api/v1/lots/*/bids").hasRole("COMPRADOR")
            .requestMatchers("/api/v1/lots/*/bids/**").hasAnyRole("OPERADOR_SUBASTA", "ADMINISTRADOR")
            .requestMatchers(HttpMethod.POST, "/api/v1/awards/*/reassignments").hasAnyRole("OPERADOR_SUBASTA", "ADMINISTRADOR")
            .requestMatchers(HttpMethod.POST, "/api/v1/awards/*/no-lien-certificate").hasAnyRole("COMPRADOR", "OPERADOR_SUBASTA", "ADMINISTRADOR")
            .requestMatchers(HttpMethod.POST, "/api/v1/awards/*/payments").hasRole("COMPRADOR")
            .requestMatchers("/api/v1/awards/**", "/api/v1/payments/**").hasAnyRole("COMPRADOR", "VENDEDOR", "CONTADOR", "OPERADOR_SUBASTA", "ADMINISTRADOR")
            .requestMatchers(HttpMethod.POST, "/api/v1/treasury/disbursements/*/cfdi").hasRole("VENDEDOR")
            .requestMatchers(HttpMethod.POST, "/api/v1/treasury/disbursements/*/release", "/api/v1/treasury/disbursements/*/hold").hasAnyRole("CONTADOR", "ADMINISTRADOR")
            .requestMatchers(HttpMethod.GET, "/api/v1/treasury/ledger").hasAnyRole("CONTADOR", "ADMINISTRADOR")
            .requestMatchers("/api/v1/treasury/**").hasAnyRole("CONTADOR", "VENDEDOR", "ADMINISTRADOR")
            .requestMatchers("/api/v1/deliveries/**").hasAnyRole("RESGUARDO", "COMPRADOR", "VENDEDOR", "OPERADOR_SUBASTA", "ADMINISTRADOR")
            .anyRequest().authenticated())
        .exceptionHandling(exceptions -> exceptions
            .authenticationEntryPoint((request, response, exception) -> {
              response.setStatus(401);
              response.setContentType("application/json;charset=UTF-8");
              response.getWriter().write("{\"status\":401,\"code\":\"NO_AUTORIZADO\",\"message\":\"Se requiere autenticación\",\"contextId\":\"\",\"details\":[]}");
            })
            .accessDeniedHandler((request, response, exception) -> {
              response.setStatus(403);
              response.setContentType("application/json;charset=UTF-8");
              response.getWriter().write("{\"status\":403,\"code\":\"ACCESO_DENEGADO\",\"message\":\"No tienes permisos para realizar esta operación\",\"contextId\":\"\",\"details\":[]}");
            }))
        .addFilterBefore(jwtFilter, UsernamePasswordAuthenticationFilter.class)
        .httpBasic(basic -> basic.disable()).formLogin(form -> form.disable()).build();
  }
}
