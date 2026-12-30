package com.kizuna.security;

import com.kizuna.model.User;
import com.kizuna.repository.UserFirestoreRepository;
import com.kizuna.repository.UserRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.stereotype.Service;

@Service
public class CustomUserDetailsService implements UserDetailsService {

    private final UserRepository userRepository;
    private final UserFirestoreRepository userFirestoreRepository;

    public CustomUserDetailsService(UserRepository userRepository) {
        this(userRepository, null);
    }

    @Autowired
    public CustomUserDetailsService(
            UserRepository userRepository,
            @Autowired(required = false) UserFirestoreRepository userFirestoreRepository) {
        this.userRepository = userRepository;
        this.userFirestoreRepository = userFirestoreRepository;
    }

    @Override
    public UserDetails loadUserByUsername(String username) throws UsernameNotFoundException {
        User user = userRepository.findByUsernameOrEmail(username).orElse(null);
        // Hydrate from Firestore after backend restart so valid Firebase/JWT sessions stay authenticated.
        if (user == null && userFirestoreRepository != null) {
            User remote = userFirestoreRepository.findByEmailOrUsername(username);
            if (remote != null && !remote.isDeleted()) {
                userRepository.save(remote);
                user = remote;
            }
        }
        if (user == null) {
            throw new UsernameNotFoundException("User not found with username: " + username);
        }

        return new UserPrincipal(
                user.getId(),
                user.getUsername(),
                user.getPassword() != null ? user.getPassword() : "",
                user.getRole()
        );
    }
}
