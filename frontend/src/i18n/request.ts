import { getRequestConfig } from 'next-intl/server';
import fs from 'node:fs';
import path from 'node:path';
import { routing } from './routing';

type Dict = Record<string, unknown>;

// Nạp toàn bộ namespace của locale cho mọi trang/role.
// Cách chia theo pathname theo header x-pathname từng làm thiếu namespace
// (vd panel bác sĩ, thẻ bác sĩ ở trang /doctors) khiến trang trừ home hiện key thô.
function setDeep(obj: Dict, parts: string[], value: unknown) {
  let cur: Dict = obj;
  for (let i = 0; i < parts.length - 1; i++) {
    const k = parts[i]!;
    const next = cur[k];
    if (!next || typeof next !== 'object' || Array.isArray(next)) cur[k] = {};
    cur = cur[k] as Dict;
  }
  cur[parts[parts.length - 1]!] = value as Dict;
}

function* walk(dir: string): Generator<string> {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) yield* walk(full);
    else if (entry.isFile() && entry.name.endsWith('.json')) yield full;
  }
}

function load(locale: 'en' | 'vi'): Dict {
  const out: Dict = {};
  const base = path.join(process.cwd(), 'src', 'message', locale);
  for (const file of walk(base)) {
    const ns = path.relative(base, file).replace(/\.json$/, '').split(path.sep);
    try {
      setDeep(out, ns, JSON.parse(fs.readFileSync(file, 'utf8')) as unknown);
    } catch {
      // File hỏng/thiếu thì bỏ qua để trang không sập vì một namespace.
    }
  }
  return out;
}

export default getRequestConfig(async ({ requestLocale }) => {
  let locale = await requestLocale;
  if (!locale || !routing.locales.some((supported) => supported === locale)) {
    locale = routing.defaultLocale;
  }
  const loc = (locale === 'vi' ? 'vi' : 'en') as 'en' | 'vi';

  return {
    locale,
    messages: load(loc),
  };
});
