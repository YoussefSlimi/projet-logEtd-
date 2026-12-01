package org.logetd;

import org.junit.jupiter.api.Test;
import org.springframework.mock.env.MockEnvironment;

import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

class LogEtdApplicationStartupTest {

    @Test
    void missingDatabasePasswordFailsWithExplicitMessage() {
        MockEnvironment environment = new MockEnvironment();

        IllegalStateException error = assertThrows(IllegalStateException.class,
                () -> LogEtdApplication.requireDatabasePassword(environment));

        assertTrue(error.getMessage().contains("DB_PASSWORD"), error.getMessage());
    }

    @Test
    void blankDatabasePasswordFails() {
        MockEnvironment environment = new MockEnvironment()
                .withProperty("spring.datasource.password", "   ");

        IllegalStateException error = assertThrows(IllegalStateException.class,
                () -> LogEtdApplication.requireDatabasePassword(environment));

        assertTrue(error.getMessage().contains("DB_PASSWORD"), error.getMessage());
    }

    @Test
    void suppliedDatabasePasswordIsAccepted() {
        MockEnvironment environment = new MockEnvironment()
                .withProperty("spring.datasource.password", "mot-de-passe-local");

        assertDoesNotThrow(() -> LogEtdApplication.requireDatabasePassword(environment));
    }

}
