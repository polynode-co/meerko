"use client";

import { X } from "lucide-react";
import { useEffect, useEffectEvent, useId, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { flushSync } from "react-dom";
import { splitEntries, takeEntries } from "@/lib/entries";
import { focusRing } from "./button";
import { bareInput, Field, fieldBoxClass } from "./field";

/** A list longer than FOLD_OVER shows its first FOLDED entries, and the rest behind "+ 9 more". */
const FOLD_OVER = 15;
const FOLDED = 12;

/**
 * A list, each entry a tag that can be taken out, in a field that grows with it. Enter or a comma adds what's typed,
 * pasting a list adds all of it, and Backspace in the empty field takes out the last one. The form gets one `name`
 * value per entry (`sentEntries` reads them), so a comma in a saved name is only a comma, and what was typed and not
 * added is sent too.
 */
export function TagField({
  name,
  label,
  hint,
  error,
  defaultValue = [],
  placeholder,
  add,
  known,
  isWrong,
  disabled,
  onChange,
  wrapClassName,
}: {
  name: string;
  label: string;
  hint?: ReactNode;
  error?: ReactNode;
  defaultValue?: readonly string[];
  /** An example, while the list is empty. */
  placeholder?: string;
  /** What the empty field says after the tags: "Add a country". */
  add: string;
  /** Names with a comma in them, which stay whole when typed or pasted. */
  known?: readonly string[];
  /** Whether the `error` is about this entry, which then turns red. */
  isWrong?: (entry: string) => boolean;
  disabled?: boolean;
  /** Something was added or taken out. */
  onChange?: () => void;
  wrapClassName?: string;
}) {
  const id = useId();
  const [tags, setTags] = useState<readonly string[]>(defaultValue);
  const [text, setText] = useState("");
  const [open, setOpen] = useState(false);
  // Read out: the tags come and go without the focus moving to them.
  const [said, setSaid] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLDivElement>(null);
  // Where the focus goes once a tag's own button is gone.
  const refocus = useRef<number>(null);

  const wrong = (tag: string) => !!error && !!isWrong?.(tag);
  const folded = !open && tags.length > FOLD_OVER && !tags.slice(FOLDED).some(wrong);
  const shown = folded ? tags.slice(0, FOLDED) : tags;

  const append = (entries: string[], rest = "") => {
    setText(rest);
    const has = new Set(tags.map((t) => t.toLowerCase()));
    const fresh = entries.filter((e) => !has.has(e.toLowerCase()) && has.add(e.toLowerCase()));
    if (!entries.length) return;
    setSaid(fresh.length ? `Added ${fresh.join(", ")}` : `${entries.join(", ")} is already in the list`);
    if (!fresh.length) return;
    // A new tag goes at the end, which a folded list hides.
    if (tags.length + fresh.length > FOLD_OVER) setOpen(true);
    setTags([...tags, ...fresh]);
    onChange?.();
  };
  const type = (value: string) => {
    if (!value.includes(",")) return setText(value);
    const { entries, rest } = takeEntries(value, known);
    append(entries, rest);
  };
  const remove = (i: number, focus: number | null) => {
    refocus.current = focus;
    setTags(tags.filter((_, j) => j !== i));
    setSaid(`Removed ${tags[i]}`);
    onChange?.();
  };

  useLayoutEffect(() => {
    if (refocus.current === null) return;
    const buttons = list.current?.querySelectorAll<HTMLElement>("li button") ?? [];
    (buttons[Math.min(refocus.current, buttons.length - 1)] ?? input.current)?.focus();
    refocus.current = null;
  }, [tags]);

  // Before the form reads its fields, what's typed becomes a tag, so it's saved and seen.
  const settle = useEffectEvent(() => {
    if (text.trim() && !input.current?.matches(":disabled")) flushSync(() => append(takeEntries(text, known, true).entries));
  });
  useEffect(() => {
    const form = input.current?.form;
    const onSubmit = () => settle();
    form?.addEventListener("submit", onSubmit);
    return () => form?.removeEventListener("submit", onSubmit);
  }, []);

  return (
    <Field {...{ id, label, hint, error, wrapClassName }}>
      <div
        ref={list}
        data-invalid={error ? true : undefined}
        onMouseDown={(e) => {
          // Anywhere in the box that isn't a tag is the field.
          if (e.target !== e.currentTarget) return;
          e.preventDefault();
          input.current?.focus();
        }}
        className={`${fieldBoxClass} flex cursor-text flex-wrap items-center gap-1.5 p-2 pb-1.5`}
      >
        {tags.map((tag, i) => (
          <input key={i} type="hidden" name={name} value={tag} disabled={disabled} />
        ))}
        {tags.length > 0 && (
          <ul role="list" aria-label={label} className="contents">
            {shown.map((tag, i) => (
              <li
                key={i}
                className={`flex max-w-full min-w-0 items-stretch rounded-kit-sm bg-white text-[14px] leading-5 ${wrong(tag) ? "text-kit-danger outline-1 -outline-offset-1 outline-kit-danger" : ""}`}
              >
                <span id={`${id}-tag-${i}`} className="min-w-0 py-1 pr-0.5 pl-2.5 break-words">
                  {tag}
                </span>
                {/* Named by "Remove" and the tag, not with an aria-label, which would put the entry in click analytics. */}
                <button
                  type="button"
                  id={`${id}-remove-${i}`}
                  aria-labelledby={`${id}-remove-${i} ${id}-tag-${i}`}
                  disabled={disabled}
                  onClick={() => remove(i, i)}
                  className={`grid min-h-7 w-6 shrink-0 place-items-center rounded-kit-sm text-kit-muted transition-colors not-disabled:hover:bg-kit-fill-hover not-disabled:hover:text-kit-text focus-visible:!-outline-offset-2 ${focusRing}`}
                >
                  <X aria-hidden className="size-[13px]" />
                  <span className="sr-only">Remove</span>
                </button>
              </li>
            ))}
          </ul>
        )}
        {tags.length > FOLD_OVER && (folded || open) && (
          <button type="button" aria-expanded={!folded} onClick={() => setOpen(folded)} className={`h-7 rounded-kit-sm px-2.5 text-[14px] font-semibold text-kit-text hover:underline ${focusRing}`}>
            {folded ? `+ ${tags.length - FOLDED} more` : "Show less"}
          </button>
        )}
        <input
          ref={input}
          id={id}
          name={name}
          value={text}
          disabled={disabled}
          placeholder={tags.length ? add : placeholder}
          autoComplete="off"
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-error` : hint ? `${id}-hint` : undefined}
          onChange={(e) => ((e.nativeEvent as InputEvent).isComposing ? setText(e.target.value) : type(e.target.value))}
          onCompositionEnd={(e) => type(e.currentTarget.value)}
          onPaste={(e) => {
            const pasted = e.clipboardData.getData("text");
            if (!/[,\r\n]/.test(pasted)) return;
            e.preventDefault();
            const { selectionStart, selectionEnd } = e.currentTarget;
            append(splitEntries(text.slice(0, selectionStart ?? text.length) + pasted + text.slice(selectionEnd ?? text.length), known));
          }}
          onKeyDown={(e) => {
            if (e.nativeEvent.isComposing) return;
            // In the empty field, Enter submits the form as in any other field.
            if (e.key === "Enter" && text.trim()) {
              e.preventDefault();
              append(takeEntries(text, known, true).entries);
            }
            // Not while it's held down, so clearing what was typed doesn't go on into the tags.
            if (e.key === "Backspace" && !text && tags.length && !e.repeat) {
              if (folded) setOpen(true);
              else remove(tags.length - 1, null);
            }
          }}
          className={`${bareInput} h-7 w-0 min-w-[132px] flex-1 px-1.5 text-ellipsis`}
        />
      </div>
      <span role="status" className="sr-only">
        {said}
      </span>
    </Field>
  );
}
