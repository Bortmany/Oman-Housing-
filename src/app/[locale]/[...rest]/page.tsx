import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { NotFoundScreen } from "@/components/layout/NotFoundScreen";
import { NOT_FOUND_HEADER } from "@/lib/notFoundRoutes";

// Every "Page not found" full page load ends here: the request guard
// (src/proxy.ts) decides an address is not found, sets the 404 status and
// sends it here, so the screen is drawn on the server inside the normal layout
// (language, direction, before-paint theme, readable with JavaScript off).
// The title comes from ../not-found.tsx (Next.js uses it for any 404).
// Without the guard's mark (in-app navigation, which the guard leaves alone)
// fall back to the built-in not-found, which always answers 404.
export default async function CatchAll() {
  if ((await headers()).get(NOT_FOUND_HEADER) !== "1") notFound();
  return <NotFoundScreen />;
}
