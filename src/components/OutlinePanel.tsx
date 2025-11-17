"use client";

import { forwardRef, useEffect, useRef } from "react";

interface OutlinePanelProps {
  content: string;
  onChange: (content: string) => void;
  isSyncing?: boolean;
  onFocus?: () => void;
  onBlur?: () => void;
  key?: string;
}

const OutlinePanel = forwardRef<HTMLDivElement, OutlinePanelProps>(
  ({ content, onChange, isSyncing = false, onFocus, onBlur, key }, ref) => {
    const isUpdatingRef = useRef(false);

    const handleInput = () => {
      const element = typeof ref === "function" ? null : ref?.current;
      if (element && !isUpdatingRef.current) {
        const newContent = element.innerHTML;
        onChange(newContent);
      }
    };

    // Update content when it changes externally (but not during user input)
    useEffect(() => {
      const element = typeof ref === "function" ? null : ref?.current;
      if (element && !isUpdatingRef.current) {
        if (element.innerHTML !== content) {
          isUpdatingRef.current = true;
          element.innerHTML = content;
          // Reset flag after a brief delay to allow React to process
          setTimeout(() => {
            isUpdatingRef.current = false;
          }, 0);
        }
      }
    }, [content, ref]);

    return (
      <div className="flex-1 overflow-auto bg-white p-[96px]">
        <div
          key={key}
          ref={ref}
          contentEditable
          onInput={handleInput}
          onFocus={onFocus}
          onBlur={onBlur}
          className={
            isSyncing
              ? "animate-pulse"
              : "min-h-full focus:outline-none flex flex-col gap-8"
          }
          style={{
            fontFamily: "var(--font-sans)",
          }}
          suppressContentEditableWarning
        />
      </div>
    );
  }
);

OutlinePanel.displayName = "OutlinePanel";

export default OutlinePanel;

