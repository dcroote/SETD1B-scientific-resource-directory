export function element<K extends keyof HTMLElementTagNameMap>(
  root: ParentNode,
  selector: string,
  tag: K,
): HTMLElementTagNameMap[K];
export function element(root: ParentNode, selector: string): HTMLElement;
export function element(
  root: ParentNode,
  selector: string,
  tag?: keyof HTMLElementTagNameMap,
): HTMLElement {
  const node = root.querySelector(selector);
  const view = node?.ownerDocument.defaultView;
  if (
    !view ||
    !(node instanceof view.HTMLElement) ||
    (tag && node.localName !== tag)
  ) {
    throw new Error(
      `Expected ${tag ?? "an HTML element"} matching ${selector}`,
    );
  }
  return node;
}

function isNode(target: EventTarget | null): target is Node {
  return (
    target !== null &&
    "ownerDocument" in target &&
    typeof target.ownerDocument === "object"
  );
}

export function closest(event: Event, selector: string): HTMLElement | null {
  const { target } = event;
  if (!isNode(target)) return null;
  const view = target.ownerDocument?.defaultView;
  if (!view || !(target instanceof view.Element)) return null;
  const control = target.closest(selector);
  return control instanceof view.HTMLElement ? control : null;
}
