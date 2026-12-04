import { LOCALES } from '../i18n';
import type { ToolDefinition } from '../types/tool';

/**
 * Normalize a string for accent-insensitive matching: lowercase, then
 * decompose diacritics (ç → c, é → e, ...) so queries like "diferencas"
 * still match "diferenças".
 */
function fold(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

/**
 * Search tools by id, keywords, title, summary and description. Accent-insensitive.
 */
export function filterTools(tools: ToolDefinition[], query: string): ToolDefinition[] {
  const q = query.trim();
  if (!q) return tools;
  const terms = fold(q).split(/\s+/).filter(Boolean);

  return tools.filter((tool) => {
    const haystackParts: string[] = [tool.id, tool.category, ...tool.keywords];
    for (const locale of Object.values(LOCALES)) {
      const tt = locale.tools[tool.id];
      if (tt) {
        haystackParts.push(tt.title, tt.summary, tt.description);
      }
      const cat = locale.categories[tool.category];
      if (cat) {
        haystackParts.push(cat.name);
      }
    }
    const haystack = fold(haystackParts.join(' '));
    return terms.every((term) => haystack.includes(term));
  });
}
