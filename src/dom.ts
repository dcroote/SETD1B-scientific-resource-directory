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
