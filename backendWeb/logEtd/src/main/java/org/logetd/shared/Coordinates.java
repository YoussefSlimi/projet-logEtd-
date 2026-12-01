package org.logetd.shared;

import java.math.BigDecimal;
import java.math.RoundingMode;

/** Utilitaire de précision : les coordonnées publiques sont arrondies au district, jamais exactes. */
public final class Coordinates {

    private Coordinates() {
    }

    public static Double roundPublic(Double value) {
        if (value == null) {
            return null;
        }
        return BigDecimal.valueOf(value).setScale(3, RoundingMode.HALF_UP).doubleValue();
    }
}
