package com.kizuna.dto.response;

public class LoginResponse {

    private String token;
    private String tokenType = "Bearer";
    private String username;
    private String role;
    private long expiresIn;
    private String firebaseCustomToken;
    private String userId;
    private String fullName;
    private String email;
    private Boolean placementCompleted;

    public LoginResponse() {
    }

    public LoginResponse(String token, String username, String role, long expiresIn) {
        this(token, username, role, expiresIn, null);
    }

    public LoginResponse(String token, String username, String role, long expiresIn, String firebaseCustomToken) {
        this.token = token;
        this.username = username;
        this.role = role;
        this.expiresIn = expiresIn;
        this.firebaseCustomToken = firebaseCustomToken;
    }

    public String getToken() {
        return token;
    }

    public void setToken(String token) {
        this.token = token;
    }

    public String getTokenType() {
        return tokenType;
    }

    public void setTokenType(String tokenType) {
        this.tokenType = tokenType;
    }

    public String getUsername() {
        return username;
    }

    public void setUsername(String username) {
        this.username = username;
    }

    public String getRole() {
        return role;
    }

    public void setRole(String role) {
        this.role = role;
    }

    public long getExpiresIn() {
        return expiresIn;
    }

    public void setExpiresIn(long expiresIn) {
        this.expiresIn = expiresIn;
    }

    public String getFirebaseCustomToken() {
        return firebaseCustomToken;
    }

    public void setFirebaseCustomToken(String firebaseCustomToken) {
        this.firebaseCustomToken = firebaseCustomToken;
    }

    public String getUserId() {
        return userId;
    }

    public void setUserId(String userId) {
        this.userId = userId;
    }

    public String getFullName() {
        return fullName;
    }

    public void setFullName(String fullName) {
        this.fullName = fullName;
    }

    public String getEmail() {
        return email;
    }

    public void setEmail(String email) {
        this.email = email;
    }

    public Boolean getPlacementCompleted() {
        return placementCompleted;
    }

    public void setPlacementCompleted(Boolean placementCompleted) {
        this.placementCompleted = placementCompleted;
    }
}