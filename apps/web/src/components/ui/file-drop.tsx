"use client";

import { FileUp } from "lucide-react";
import { useId, useRef, useState } from "react";
import { buttonClass } from "./button";
import { errorClass } from "./field";

/**
 * A file field you can also drop a file on. It's a real file input, so it goes in a form by its `name`; `onFile` hears
 * about each pick. `accept` limits the picker, and a dropped file of another type is refused the same way.
 */
export function FileDrop({
  name,
  title,
  hint,
  accept,
  required,
  disabled,
  error,
  onFile,
}: {
  name: string;
  title: string;
  hint?: string;
  accept?: string;
  required?: boolean;
  disabled?: boolean;
  error?: string | null;
  onFile?: (file: File | null) => void;
}) {
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<string | null>(null);
  const [over, setOver] = useState(false);
  const [refused, setRefused] = useState(false);
  const picked = (f: File | null) => {
    setRefused(false);
    setFile(f?.name ?? null);
    onFile?.(f);
  };
  const fits = (f: File) =>
    !accept ||
    accept.split(",").some((a) => {
      const want = a.trim().toLowerCase();
      if (want.startsWith(".")) return f.name.toLowerCase().endsWith(want);
      return want.endsWith("/*") ? f.type.startsWith(want.slice(0, -1)) : f.type === want;
    });
  const message = refused ? `That file can't be used here. Choose ${accept}.` : error;
  return (
    <div className="flex flex-col gap-1.5">
      <label
        htmlFor={id}
        onDragOver={(e) => {
          e.preventDefault();
          if (!disabled) setOver(true);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setOver(false);
          const f = e.dataTransfer.files[0];
          if (disabled || !f) return;
          if (!fits(f)) return setRefused(true);
          const one = new DataTransfer();
          one.items.add(f);
          input.current!.files = one.files;
          picked(f);
        }}
        className={`flex flex-col items-center gap-2 rounded-kit border border-dashed p-5 text-center transition-colors focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-kit-ink ${
          disabled ? "cursor-not-allowed opacity-50" : "cursor-pointer"
        } ${message ? "border-kit-danger bg-white" : over ? "border-kit-ink bg-kit-soft" : "border-kit-line-strong bg-kit-surface hover:border-kit-dim"}`}
      >
        <FileUp aria-hidden className="size-5 text-kit-muted" />
        <span className="text-[15px] font-semibold text-kit-text">{title}</span>
        {hint && <span className="text-[13px] text-kit-muted">{hint}</span>}
        <span className="flex max-w-full items-center gap-2.5 pt-1">
          <span className={buttonClass("outline", "sm")}>Choose file</span>
          <span className="min-w-0 truncate text-[13px] text-kit-muted">{file ?? "No file chosen"}</span>
        </span>
        <input
          ref={input}
          id={id}
          name={name}
          type="file"
          accept={accept}
          required={required}
          disabled={disabled}
          aria-invalid={message ? true : undefined}
          aria-describedby={message ? `${id}-error` : undefined}
          onChange={(e) => picked(e.target.files?.[0] ?? null)}
          className="sr-only"
        />
      </label>
      {message && (
        <p id={`${id}-error`} role="alert" className={errorClass}>
          {message}
        </p>
      )}
    </div>
  );
}
