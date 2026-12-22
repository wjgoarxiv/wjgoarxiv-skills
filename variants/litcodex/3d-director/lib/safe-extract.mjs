// Path checks for downloaded archives and include paths: an entry that is absolute, holds a drive letter or climbs out
// of the target folder is rejected. 3d-assets builds its extractor on this.
import { isAbsolute, normalize, relative, resolve, sep } from 'node:path';

/** The resolved destination of an archive entry under root, or null when the entry would land outside it. */
export function safeEntryPath(root, entry) {
  const name = String(entry ?? '');
  if (!name || name.includes('\0') || isAbsolute(name) || /^[A-Za-z]:/u.test(name) || name.startsWith('\\')) return null;
  const dest = resolve(root, normalize(name.replace(/\\/gu, '/')));
  const rel = relative(resolve(root), dest);
  if (!rel || rel === '..' || rel.startsWith(`..${sep}`) || isAbsolute(rel)) return null;
  return dest;
}

/** The entries of a listing that would escape root; empty means every entry is safe. */
export function unsafeEntries(root, entries) {
  return entries.filter((e) => safeEntryPath(root, e) === null);
}
