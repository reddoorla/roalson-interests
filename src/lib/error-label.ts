/** What the error page calls itself: its divider label, and (through the
 *  layout) the tab's title and og:title, so the three cannot disagree. */
export function errorLabel(status: number): string {
  return status === 404 ? "Page not found" : "Something went wrong";
}
