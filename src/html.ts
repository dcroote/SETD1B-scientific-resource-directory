// Safe-by-default HTML template tag. Interpolated strings and numbers are escaped;
// already-escaped Html values pass through unchanged. Use `raw` only for trusted HTML fields.

const escapes: Record<string, string> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
};

export function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (char) => escapes[char] ?? char);
}

export class Html {
  readonly markup: string;

  constructor(markup: string) {
    this.markup = markup;
  }
}

export type HtmlValue =
  Html | string | number | false | null | undefined | readonly HtmlValue[];

function isHtmlArray(value: HtmlValue): value is readonly HtmlValue[] {
  return Array.isArray(value);
}

function render(value: HtmlValue): string {
  if (value === false || value === null || value === undefined) return "";
  if (value instanceof Html) return value.markup;
  if (isHtmlArray(value)) return value.map(render).join("");
  return escapeHtml(String(value));
}

export const raw = (markup: string): Html => new Html(markup);

export function html(
  strings: TemplateStringsArray,
  ...values: HtmlValue[]
): Html {
  let out = strings[0] ?? "";
  for (let i = 0; i < values.length; i++) {
    out += render(values[i]) + (strings[i + 1] ?? "");
  }
  return new Html(out);
}

export function joinHtml(
  values: readonly HtmlValue[],
  separator: HtmlValue = "",
): Html {
  const parts = values.map(render).filter((part) => part !== "");
  return new Html(parts.join(render(separator)));
}

export function setHtml(el: Element, value: HtmlValue): void {
  el.innerHTML = render(value);
}
