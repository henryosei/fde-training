import type { KeyboardEvent } from "react";

/** For a textarea in a form: Enter submits, and Shift+Enter adds a line. */
export function submitOnEnter(event: KeyboardEvent<HTMLTextAreaElement>) {
  // While composing, as in Japanese, Enter accepts a suggestion.
  if (
    event.key === "Enter" &&
    !event.shiftKey &&
    !event.nativeEvent.isComposing
  ) {
    event.preventDefault();
    event.currentTarget.form?.requestSubmit();
  }
}
