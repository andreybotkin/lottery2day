/** The four places a visitor returns to. On a phone they form the tab bar. */
export const MAIN_LINKS = [
  ["home", "/"],
  ["history", "/history"],
  ["play", "/play"],
  ["draws", "/draws"],
] as const;

export const MORE_LINKS = [
  ["lab", "/lab"],
  ["models", "/models"],
  ["blog", "/blog"],
  ["method", "/method"],
] as const;

export const isCurrent = (pathname: string, href: string) =>
  href === "/" ? pathname === "/" : pathname.startsWith(href);
