import { describe, expect, it } from "vitest";

import { animateIn } from "./animateIn";

// app.css shows a server-hidden element after 8s when no script has mounted
// (#43). A finished animation on it at mount is that fail-safe having run.
function mounted(playState: AnimationPlayState) {
  const el = document.createElement("div");
  el.setAttribute("data-reveal", "");
  el.getAnimations = () => [{ playState } as Animation];
  document.body.append(el);
  const action = animateIn(el);
  return { el, action };
}

describe("animateIn after the missing-bundle fail-safe", () => {
  it("leaves an element it has shown in view", () => {
    const { el, action } = mounted("finished");
    expect(el.hasAttribute("data-reveal")).toBe(false);
    expect(el.getAttribute("style") ?? "").toBe("");
    action.destroy?.();
  });

  it("still holds one it has not reached yet", () => {
    const { el, action } = mounted("running");
    expect(el.style.opacity).toBe("0");
    action.destroy?.();
  });
});
