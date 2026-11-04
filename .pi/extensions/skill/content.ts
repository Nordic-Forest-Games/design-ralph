export function skillBody(content: string): string {
  const withoutFrontmatter = content.replace(
    /^\uFEFF?---\r?\n[\s\S]*?\r?\n---\r?\n?/,
    ''
  );
  return withoutFrontmatter.trim();
}

export function formatSkillContent(
  content: string,
  argumentsText?: string
): string {
  const body = skillBody(content);
  const argumentsValue = argumentsText?.trim();
  return argumentsValue ? `${body}\n\nUser: ${argumentsValue}` : body;
}
