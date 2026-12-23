package com.kizuna.repository;

import com.google.api.core.ApiFuture;
import com.google.cloud.firestore.*;
import com.kizuna.model.User;
import org.springframework.stereotype.Repository;

import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.ExecutionException;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.TimeoutException;

@Repository
public class UserFirestoreRepository {

    private final Firestore firestore;
    private static final String COLLECTION_NAME = "users";
    private static final long TIMEOUT_SECONDS = 3;

    public UserFirestoreRepository(Firestore firestore) {
        this.firestore = firestore;
    }

    // CREATE / UPDATE
    public String saveUser(User user) throws ExecutionException, InterruptedException {
        if (user.getId() == null || user.getId().isBlank()) {
            user.setId("usr_" + Long.toString(System.currentTimeMillis(), 36));
        }
        try {
            firestore.collection(COLLECTION_NAME)
                    .document(user.getId())
                    .set(user).get(TIMEOUT_SECONDS, TimeUnit.SECONDS);
            return user.getId();
        } catch (TimeoutException e) {
            throw new ExecutionException("Firestore saveUser timed out", e);
        }
    }

    // READ ALL (GET)
    public List<User> getAllUsers() throws ExecutionException, InterruptedException {
        try {
            ApiFuture<QuerySnapshot> future = firestore.collection(COLLECTION_NAME)
                    .whereEqualTo("isDeleted", false)
                    .get();
            List<QueryDocumentSnapshot> documents = future.get(TIMEOUT_SECONDS, TimeUnit.SECONDS).getDocuments();
            List<User> users = new ArrayList<>();
            for (DocumentSnapshot document : documents) {
                User u = document.toObject(User.class);
                if (u != null && !u.isDeleted()) {
                    if (u.getId() == null || u.getId().isBlank()) u.setId(document.getId());
                    users.add(u);
                }
            }
            return users;
        } catch (TimeoutException e) {
            throw new ExecutionException("Firestore getAllUsers timed out", e);
        }
    }

    // READ ONE (GET)
    public User getUserById(String id) throws ExecutionException, InterruptedException {
        try {
            DocumentReference docRef = firestore.collection(COLLECTION_NAME).document(id);
            ApiFuture<DocumentSnapshot> future = docRef.get();
            DocumentSnapshot document = future.get(TIMEOUT_SECONDS, TimeUnit.SECONDS);
            if (document.exists()) {
                User u = document.toObject(User.class);
                if (u != null && (u.getId() == null || u.getId().isBlank())) {
                    u.setId(document.getId());
                }
                return u;
            }
            return null;
        } catch (TimeoutException e) {
            throw new ExecutionException("Firestore getUserById timed out", e);
        }
    }

    // FIND ALL BY EMAIL (detects legacy duplicate docs created before account unification)
    public List<User> findAllByEmail(String email) {
        List<User> results = new ArrayList<>();
        if (firestore == null || email == null || email.isBlank()) return results;
        String clean = email.trim().toLowerCase();
        try {
            var snapEmail = firestore.collection(COLLECTION_NAME)
                    .whereEqualTo("email", clean)
                    .limit(10)
                    .get()
                    .get(TIMEOUT_SECONDS, TimeUnit.SECONDS);
            for (DocumentSnapshot doc : snapEmail.getDocuments()) {
                User u = doc.toObject(User.class);
                if (u != null) {
                    if (u.getId() == null || u.getId().isBlank()) u.setId(doc.getId());
                    results.add(u);
                }
            }
        } catch (Exception ignored) {
        }
        return results;
    }

    // Check whether user_progress/{userId} records a completed placement test
    public boolean hasPlacementRecord(String userId) {
        if (firestore == null || userId == null || userId.isBlank()) return false;
        try {
            DocumentSnapshot doc = firestore.collection("user_progress")
                    .document(userId)
                    .get()
                    .get(TIMEOUT_SECONDS, TimeUnit.SECONDS);
            if (!doc.exists()) return false;
            String lastPlacementAt = doc.getString("lastPlacementAt");
            return lastPlacementAt != null && !lastPlacementAt.isBlank();
        } catch (Exception ignored) {
            return false;
        }
    }

    // FIND BY EMAIL (exact lowercase match)
    public User findByEmail(String email) {
        if (firestore == null || email == null || email.isBlank()) return null;
        String clean = email.trim().toLowerCase();
        try {
            var snapEmail = firestore.collection(COLLECTION_NAME)
                    .whereEqualTo("email", clean)
                    .limit(1)
                    .get()
                    .get(TIMEOUT_SECONDS, TimeUnit.SECONDS);
            if (!snapEmail.isEmpty()) {
                DocumentSnapshot doc = snapEmail.getDocuments().get(0);
                User u = doc.toObject(User.class);
                if (u != null) {
                    if (u.getId() == null || u.getId().isBlank()) u.setId(doc.getId());
                    return u;
                }
            }
        } catch (Exception ignored) {
        }
        return null;
    }

    // FIND BY EMAIL OR USERNAME
    public User findByEmailOrUsername(String identifier) {
        if (firestore == null || identifier == null || identifier.isBlank()) return null;
        String clean = identifier.trim().toLowerCase();
        try {
            var snapEmail = firestore.collection(COLLECTION_NAME)
                    .whereEqualTo("email", clean)
                    .limit(1)
                    .get()
                    .get(TIMEOUT_SECONDS, TimeUnit.SECONDS);
            if (!snapEmail.isEmpty()) {
                DocumentSnapshot doc = snapEmail.getDocuments().get(0);
                User u = doc.toObject(User.class);
                if (u != null) {
                    if (u.getId() == null || u.getId().isBlank()) u.setId(doc.getId());
                    return u;
                }
            }
            var snapUser = firestore.collection(COLLECTION_NAME)
                    .whereEqualTo("username", clean)
                    .limit(1)
                    .get()
                    .get(TIMEOUT_SECONDS, TimeUnit.SECONDS);
            if (!snapUser.isEmpty()) {
                DocumentSnapshot doc = snapUser.getDocuments().get(0);
                User u = doc.toObject(User.class);
                if (u != null) {
                    if (u.getId() == null || u.getId().isBlank()) u.setId(doc.getId());
                    return u;
                }
            }
        } catch (Exception ignored) {
        }
        return null;
    }

    // SOFT DELETE
    public void softDeleteUser(String id) throws ExecutionException, InterruptedException {
        try {
            firestore.collection(COLLECTION_NAME)
                    .document(id)
                    .update("isDeleted", true)
                    .get(TIMEOUT_SECONDS, TimeUnit.SECONDS);
        } catch (TimeoutException e) {
            throw new ExecutionException("Firestore softDeleteUser timed out", e);
        }
    }
}
