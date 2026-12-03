/**
 * Where to go after sign-in. Only same-site paths are allowed, so a crafted
 * `?next=` link cannot send someone to another website (open redirect).
 */
export function safeNextPath(value: string | null | undefined): string {
  if (!value || !value.startsWith("/")) return "/";
  // "//host" and "/\host" are read by browsers as another site.
  if (value.startsWith("//") || value.startsWith("/\\")) return "/";
  // Control characters (tabs, new lines) are stripped by browsers and can hide the above.
  if (/[\u0000-\u001f\u007f]/.test(value)) return "/";
  return value;
}
