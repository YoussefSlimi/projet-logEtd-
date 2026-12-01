package org.logetd.dto;

/** Contenu binaire d'une photo et son type MIME, sans chemin de stockage. */
public record PhotoFile(byte[] content, String contentType) {
}
