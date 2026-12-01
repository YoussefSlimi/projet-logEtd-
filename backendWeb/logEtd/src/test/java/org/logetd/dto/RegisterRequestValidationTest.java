package org.logetd.dto;

import jakarta.validation.Validation;
import jakarta.validation.Validator;
import jakarta.validation.ValidatorFactory;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;
import org.logetd.shared.Role;

import static org.junit.jupiter.api.Assertions.assertTrue;

/** Contrôle de saisie de l'inscription : email réel et mot de passe robuste. */
class RegisterRequestValidationTest {

    private static ValidatorFactory factory;
    private static Validator validator;

    @BeforeAll
    static void setUp() {
        factory = Validation.buildDefaultValidatorFactory();
        validator = factory.getValidator();
    }

    @AfterAll
    static void tearDown() {
        factory.close();
    }

    private static RegisterRequest request(String email, String password) {
        return new RegisterRequest("+21612345678", email, password, "Etudiant Test", Role.TENANT);
    }

    private static boolean hasFieldViolation(RegisterRequest request, String field) {
        return validator.validate(request).stream()
                .anyMatch(violation -> violation.getPropertyPath().toString().equals(field));
    }

    @Test
    void acceptsStrongPasswordAndValidEmail() {
        assertTrue(validator.validate(request("etudiant@monastir.tn", "Password123!")).isEmpty());
    }

    @Test
    void rejectsWeakPasswords() {
        assertTrue(hasFieldViolation(request("etudiant@monastir.tn", "password123!"), "password"), "minuscule manquante");
        assertTrue(hasFieldViolation(request("etudiant@monastir.tn", "PASSWORD123!"), "password"), "majuscule manquante");
        assertTrue(hasFieldViolation(request("etudiant@monastir.tn", "Password!"), "password"), "chiffre manquant");
        assertTrue(hasFieldViolation(request("etudiant@monastir.tn", "Password123"), "password"), "symbole manquant");
        assertTrue(hasFieldViolation(request("etudiant@monastir.tn", "Password 123!"), "password"), "espace interdit");
        assertTrue(hasFieldViolation(request("etudiant@monastir.tn", "Pass1!"), "password"), "mot de passe trop court");
    }

    @Test
    void rejectsMalformedEmails() {
        assertTrue(hasFieldViolation(request("etudiant@monastir", "Password123!"), "email"), "domaine sans point");
        assertTrue(hasFieldViolation(request("etudiant monastir.tn", "Password123!"), "email"), "arobase manquante");
        assertTrue(hasFieldViolation(request("etudiant @monastir.tn", "Password123!"), "email"), "espace interdit");
    }
}
