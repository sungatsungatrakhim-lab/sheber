// Правила пароля: от 8 символов, только латинские буквы, цифры и обычные символы, без пробелов,
// хотя бы одна заглавная буква.
// Возвращает ключ текста ошибки или null, если пароль подходит.
export type PasswordProblem = "pw.short" | "pw.space" | "pw.latin" | "pw.upper" | null;

export function passwordProblem(p: string): PasswordProblem {
  if (/\s/.test(p)) return "pw.space";
  if (/[^\x21-\x7E]/.test(p)) return "pw.latin"; // всё, что не латиница/цифры/символы ASCII (например, кириллица)
  if (p.length < 8) return "pw.short";
  if (!/[A-Z]/.test(p)) return "pw.upper";
  return null;
}
