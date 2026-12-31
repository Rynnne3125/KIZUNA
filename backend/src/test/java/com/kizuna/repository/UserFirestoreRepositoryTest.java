package com.kizuna.repository;

import com.google.api.core.ApiFutures;
import com.google.cloud.firestore.CollectionReference;
import com.google.cloud.firestore.Firestore;
import com.google.cloud.firestore.Query;
import com.google.cloud.firestore.QueryDocumentSnapshot;
import com.google.cloud.firestore.QuerySnapshot;
import com.kizuna.model.User;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

class UserFirestoreRepositoryTest {

    @Test
    @DisplayName("findByEmailOrUsername preserves uppercase username casing before lowercase fallback")
    void preservesUppercaseUsernameBeforeLowercaseFallback() {
        Firestore firestore = mock(Firestore.class);
        CollectionReference users = mock(CollectionReference.class);
        when(firestore.collection("users")).thenReturn(users);

        Query emailQuery = mock(Query.class);
        Query exactUserQuery = mock(Query.class);
        QuerySnapshot emptySnap = mock(QuerySnapshot.class);
        when(emptySnap.isEmpty()).thenReturn(true);

        QuerySnapshot exactSnap = mock(QuerySnapshot.class);
        QueryDocumentSnapshot doc = mock(QueryDocumentSnapshot.class);
        User stored = new User("usr_mixed", "PhongTT", "", "Phong", "phong@example.com", "ROLE_USER", true);
        when(exactSnap.isEmpty()).thenReturn(false);
        when(exactSnap.getDocuments()).thenReturn(List.of(doc));
        when(doc.toObject(User.class)).thenReturn(stored);

        when(users.whereEqualTo("email", "phongtt")).thenReturn(emailQuery);
        when(emailQuery.limit(1)).thenReturn(emailQuery);
        when(emailQuery.get()).thenReturn(ApiFutures.immediateFuture(emptySnap));

        when(users.whereEqualTo("username", "PhongTT")).thenReturn(exactUserQuery);
        when(exactUserQuery.limit(1)).thenReturn(exactUserQuery);
        when(exactUserQuery.get()).thenReturn(ApiFutures.immediateFuture(exactSnap));

        UserFirestoreRepository repo = new UserFirestoreRepository(firestore);
        User found = repo.findByEmailOrUsername("PhongTT");

        assertNotNull(found);
        assertEquals("usr_mixed", found.getId());
        assertEquals("PhongTT", found.getUsername());
    }

    @Test
    @DisplayName("findByEmailOrUsername falls back to lowercase username when exact case is absent")
    void fallsBackToLowercaseUsernameWhenExactMissing() {
        Firestore firestore = mock(Firestore.class);
        CollectionReference users = mock(CollectionReference.class);
        when(firestore.collection("users")).thenReturn(users);

        Query emailQuery = mock(Query.class);
        Query exactUserQuery = mock(Query.class);
        Query lowerUserQuery = mock(Query.class);
        QuerySnapshot emptySnap = mock(QuerySnapshot.class);
        when(emptySnap.isEmpty()).thenReturn(true);

        QuerySnapshot lowerSnap = mock(QuerySnapshot.class);
        QueryDocumentSnapshot doc = mock(QueryDocumentSnapshot.class);
        User stored = new User("usr_lower", "phongtt", "", "Phong", "phong@example.com", "ROLE_USER", true);
        when(lowerSnap.isEmpty()).thenReturn(false);
        when(lowerSnap.getDocuments()).thenReturn(List.of(doc));
        when(doc.toObject(User.class)).thenReturn(stored);

        when(users.whereEqualTo("email", "phongtt")).thenReturn(emailQuery);
        when(emailQuery.limit(1)).thenReturn(emailQuery);
        when(emailQuery.get()).thenReturn(ApiFutures.immediateFuture(emptySnap));

        when(users.whereEqualTo("username", "PhongTT")).thenReturn(exactUserQuery);
        when(exactUserQuery.limit(1)).thenReturn(exactUserQuery);
        when(exactUserQuery.get()).thenReturn(ApiFutures.immediateFuture(emptySnap));

        when(users.whereEqualTo("username", "phongtt")).thenReturn(lowerUserQuery);
        when(lowerUserQuery.limit(1)).thenReturn(lowerUserQuery);
        when(lowerUserQuery.get()).thenReturn(ApiFutures.immediateFuture(lowerSnap));

        UserFirestoreRepository repo = new UserFirestoreRepository(firestore);
        User found = repo.findByEmailOrUsername("PhongTT");

        assertNotNull(found);
        assertEquals("usr_lower", found.getId());
    }

    @Test
    @DisplayName("findByEmailOrUsername returns null for blank identifier")
    void returnsNullForBlankIdentifier() {
        UserFirestoreRepository repo = new UserFirestoreRepository(mock(Firestore.class));
        assertNull(repo.findByEmailOrUsername("   "));
    }
}
