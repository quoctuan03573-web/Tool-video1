export function deriveSlug(context: string): string {
  const today = new Date().toISOString().slice(0, 10); // YYYY-MM-DD
  const slug = context
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .replace(/\s+/g, '-')
    .replace(/[^a-z0-9-]/g, '')
    .split('-')
    .filter(Boolean)
    .slice(0, 8)
    .join('-');
  return `${today}-${slug}`;
}
