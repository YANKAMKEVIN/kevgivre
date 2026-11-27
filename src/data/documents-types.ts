export interface DocDef {
  title: string;
  /** Paragraphes. */
  body: string[];
  /** Illustration facultative (identifiant d'image dans public/art). */
  art?: string;
}
