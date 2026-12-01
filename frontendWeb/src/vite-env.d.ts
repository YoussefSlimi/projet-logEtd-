/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Origine publique du site, utile quand l'APK doit être joignable depuis un téléphone. */
  readonly VITE_PUBLIC_URL?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
