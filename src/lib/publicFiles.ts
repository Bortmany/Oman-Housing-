// "Is this a real file in public/?" — the disk check the request guard
// (src/proxy.ts) hands to isMissingFileAddress (src/lib/notFoundRoutes.ts),
// so a missing file inside a static folder (/templates/nope.csv) gets the
// full "Page not found" screen while every real file passes untouched.
//
// Fails OPEN: if the public folder itself can't be found (an unusual
// deployment layout), every address counts as a real file, exactly as
// before this check existed — a real file is never blocked.

import { statSync } from "node:fs";
import { join, resolve, sep } from "node:path";

export function publicFileExists(relativePath: string, root = join(process.cwd(), "public")): boolean {
  const base = resolve(root);
  try {
    if (!statSync(base).isDirectory()) return true;
  } catch {
    return true;
  }
  const target = resolve(base, relativePath);
  // "..", or an absolute path, can never reach outside public/.
  if (target !== base && !target.startsWith(base + sep)) return false;
  try {
    return statSync(target).isFile();
  } catch {
    return false;
  }
}
