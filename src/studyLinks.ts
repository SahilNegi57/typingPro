// Public links identify only the notice. Fragment navigation also works
// when the standalone file is opened without a web server.
export function isStudyLink() {
  const { hash, searchParams, pathname, protocol } = new URL(location.href);
  if (hash) return /^#\/?study(?:[/?]|$)/i.test(hash);
  return searchParams.get("mode")?.toLowerCase() === "study" ||
    (protocol !== "file:" && /\/study(?:\/|$)/i.test(pathname));
}

type Tab = "Practice" | "Pages" | "Study";

export function recordStudyVisit(current: Tab, next: Tab) {
  if (next === "Study")
    history.replaceState({ ...history.state, studyReturn: current }, "");
  const url = new URL(location.href);
  url.hash = next.toLowerCase();
  history.pushState({ studyReturn: next }, "", url);
}
