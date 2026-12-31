package com.kizuna.security;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.AuthenticationProvider;
import org.springframework.security.authentication.dao.DaoAuthenticationProvider;
import org.springframework.security.config.Customizer;
import org.springframework.security.config.annotation.authentication.configuration.AuthenticationConfiguration;
import org.springframework.security.config.annotation.method.configuration.EnableMethodSecurity;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.config.annotation.web.configurers.AbstractHttpConfigurer;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.CorsConfigurationSource;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;

import java.util.Arrays;
import java.util.List;

@Configuration
@EnableWebSecurity
@EnableMethodSecurity
public class SecurityConfig {

    private final JwtAuthenticationFilter jwtAuthenticationFilter;
    private final JwtAuthenticationEntryPoint unauthorizedHandler;
    private final JwtAccessDeniedHandler accessDeniedHandler;
    private final CustomUserDetailsService userDetailsService;

    @Value("${kizuna.cors.allowed-origins:http://localhost:5173,http://127.0.0.1:5173,http://localhost:8080,https://kizuna-thanhphongit.duckdns.org}")
    private String allowedOrigins;

    public SecurityConfig(JwtAuthenticationFilter jwtAuthenticationFilter,
                          JwtAuthenticationEntryPoint unauthorizedHandler,
                          JwtAccessDeniedHandler accessDeniedHandler,
                          CustomUserDetailsService userDetailsService) {
        this.jwtAuthenticationFilter = jwtAuthenticationFilter;
        this.unauthorizedHandler = unauthorizedHandler;
        this.accessDeniedHandler = accessDeniedHandler;
        this.userDetailsService = userDetailsService;
    }

    @Bean
    public PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder();
    }

    @Bean
    public AuthenticationProvider authenticationProvider() {
        DaoAuthenticationProvider authProvider = new DaoAuthenticationProvider();
        authProvider.setUserDetailsService(userDetailsService);
        authProvider.setPasswordEncoder(passwordEncoder());
        return authProvider;
    }

    @Bean
    public AuthenticationManager authenticationManager(AuthenticationConfiguration config) throws Exception {
        return config.getAuthenticationManager();
    }

    @Bean
    public SecurityFilterChain securityFilterChain(HttpSecurity http) throws Exception {
        http
                .csrf(AbstractHttpConfigurer::disable)
                .cors(Customizer.withDefaults())
                .sessionManagement(session -> session.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
                .exceptionHandling(exceptions -> exceptions
                        .authenticationEntryPoint(unauthorizedHandler)
                        .accessDeniedHandler(accessDeniedHandler)
                )
                .authorizeHttpRequests(auth -> auth
                        // Public endpoints
                        .requestMatchers("/api/v1/auth/**").permitAll()
                        .requestMatchers("/api/v1/health/**").permitAll()
                        .requestMatchers(HttpMethod.GET, "/api/v1/system/status").permitAll()
                        .requestMatchers(HttpMethod.GET, "/api/v1/notifications/public-config").permitAll()
                        .requestMatchers(HttpMethod.GET, "/api/v1/notifications/feed").permitAll()
                        .requestMatchers(HttpMethod.POST, "/api/v1/notifications/fcm-token").permitAll()
                        .requestMatchers(HttpMethod.POST, "/api/v1/placement/assessment").authenticated()
                        .requestMatchers(HttpMethod.POST, "/api/v1/ai/sensei/evaluate").authenticated()
                        .requestMatchers(HttpMethod.POST, "/api/v1/ai/sensei/roleplay-turn").authenticated()
                        .requestMatchers(HttpMethod.POST, "/api/v1/ai/sensei/sample-dialogue").authenticated()
                        .requestMatchers(HttpMethod.POST, "/api/v1/ai/exam/explain").authenticated()
                        .requestMatchers(HttpMethod.POST, "/api/v1/ai/lesson-challenge").authenticated()
                        .requestMatchers(HttpMethod.POST, "/api/v1/ai/daily-quest/generate").authenticated()
                        .requestMatchers(HttpMethod.POST, "/api/v1/ai/appeals").authenticated()
                        .requestMatchers("/error").permitAll()

                        // Shared endpoints for both USER and ADMIN
                        .requestMatchers("/api/v1/curriculum/**").hasAnyRole("USER", "ADMIN")
                        .requestMatchers("/api/v1/leaderboard/**").hasAnyRole("USER", "ADMIN")
                        .requestMatchers("/api/v1/notifications/**").hasAnyRole("USER", "ADMIN")
                        .requestMatchers("/api/v1/arena/**").authenticated()
                        .requestMatchers("/api/v1/knowledge-graph/**").authenticated()
                        .requestMatchers("/api/v1/ai/protege/**").authenticated()
                        .requestMatchers("/api/v1/immersion/**").authenticated()
                        .requestMatchers("/api/v1/lab/**").authenticated()
                        .requestMatchers(HttpMethod.GET, "/api/v1/tts/ja").permitAll()
                        .requestMatchers(HttpMethod.GET, "/api/v1/tts/status").authenticated()

                        // Role-based authorization
                        .requestMatchers("/api/v1/admin/**").hasRole("ADMIN")
                        .requestMatchers("/api/v1/user/srs/**").hasAnyRole("USER", "ADMIN")
                        .requestMatchers("/api/v1/user/practice-sessions/**").hasAnyRole("USER", "ADMIN")
                        .requestMatchers("/api/v1/user/**").hasRole("USER")

                        // Any other request requires authentication
                        .anyRequest().authenticated()
                )
                .authenticationProvider(authenticationProvider())
                .addFilterBefore(jwtAuthenticationFilter, UsernamePasswordAuthenticationFilter.class);

        return http.build();
    }

    @Bean
    public CorsConfigurationSource corsConfigurationSource() {
        CorsConfiguration configuration = new CorsConfiguration();
        List<String> origins = Arrays.stream(allowedOrigins.split(","))
                .map(String::trim)
                .filter(s -> !s.isEmpty())
                .toList();
        configuration.setAllowedOriginPatterns(origins);
        configuration.setAllowedMethods(Arrays.asList("GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"));
        configuration.setAllowedHeaders(Arrays.asList("Authorization", "Content-Type", "X-Requested-With"));
        configuration.setAllowCredentials(true);
        configuration.setMaxAge(3600L);

        UrlBasedCorsConfigurationSource source = new UrlBasedCorsConfigurationSource();
        source.registerCorsConfiguration("/**", configuration);
        return source;
    }
}
