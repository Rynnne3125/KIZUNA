package com.kizuna.service;

import com.kizuna.dto.request.LoginRequest;
import com.kizuna.dto.request.RegisterRequest;
import com.kizuna.dto.response.LoginResponse;
import com.kizuna.dto.response.UserResponse;
import com.kizuna.model.User;

import java.util.Map;

public interface UserService {

    LoginResponse login(LoginRequest loginRequest);

    LoginResponse register(RegisterRequest registerRequest);

    boolean isEmailRegistered(String email);

    Map<String, Object> getEmailAuthHint(String email);

    LoginResponse exchangeFirebaseIdToken(String idToken);

    UserResponse getCurrentUser(String username);

    User findByUsername(String username);

    void initDefaultUsers();
}
