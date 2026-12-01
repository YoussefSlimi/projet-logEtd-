package org.logetd;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.core.env.Environment;
import org.springframework.scheduling.annotation.EnableScheduling;

@SpringBootApplication
@EnableScheduling
public class LogEtdApplication {

    private static final String DB_PASSWORD_PROPERTY = "spring.datasource.password";

    public static void main(String[] args) {
        SpringApplication application = new SpringApplication(LogEtdApplication.class);
        application.addInitializers(context -> requireDatabasePassword(context.getEnvironment()));
        application.run(args);
    }

    static void requireDatabasePassword(Environment environment) {
        String password = environment.getProperty(DB_PASSWORD_PROPERTY);
        if (password == null || password.isBlank()) {
            throw new IllegalStateException(
                    "DB_PASSWORD est absent : definir la variable d'environnement DB_PASSWORD "
                            + "(ou -Dspring.datasource.password / --spring.datasource.password=<valeur>) "
                            + "avant de demarrer l'application."
            );
        }
    }

}
