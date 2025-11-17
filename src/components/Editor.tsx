"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import {
  Bold01,
  Italic01,
  Underline01,
  List,
  Link01,
  Clock,
  ArrowLeft as ArrowLeftIcon,
  Feather,
  ArrowNarrowLeft,
  ArrowNarrowRight,
} from "@untitledui/icons";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import OutlinePanel from "@/components/OutlinePanel";

interface EditorProps {
  content: string;
  onChange: (content: string) => void;
  outline?: string;
  onOutlineChange?: (outline: string) => void;
  title?: string;
}

interface OutlineItem {
  level: number;
  text: string;
  preview: string;
  bullets?: string[];
}

interface DocumentSection {
  heading: Element | null;
  headingIndex: number;
  content: string;
  startOffset: number;
  endOffset: number;
  nextHeading: Element | null;
}

interface SectionContext {
  previousSection?: string;
  currentSection: string;
  nextSection?: string;
  sectionHeading: string;
}

export default function Editor({
  content,
  onChange,
  outline: savedOutline,
  onOutlineChange,
  title,
}: EditorProps) {
  const editorRef = useRef<HTMLDivElement>(null);
  const outlineEditorRef = useRef<HTMLDivElement>(null);
  const [isFocused, setIsFocused] = useState(false);
  const [mode, setMode] = useState<"writing" | "outline">("writing");
  const [outline, setOutline] = useState<OutlineItem[]>([]);
  const [outlineContent, setOutlineContent] = useState<string>(
    savedOutline || ""
  );
  const [isSyncing, setIsSyncing] = useState(false);
  const documentSyncTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const outlineSyncTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const isSyncingFromDocumentRef = useRef(false);
  const isSyncingFromOutlineRef = useRef(false);
  const lastSyncedOutlineRef = useRef<string>("");
  const lastContentSnapshotRef = useRef<string>("");
  const lastOutlineSnapshotRef = useRef<string>("");

  // Utility: Get the section containing the cursor position
  const getCurrentSection = useCallback(
    (editorElement: HTMLElement): DocumentSection | null => {
      const selection = window.getSelection();
      if (!selection || selection.rangeCount === 0) return null;

      const range = selection.getRangeAt(0);
      const container = range.commonAncestorContainer;

      // Find the closest heading in the actual editor DOM
      let cursorElement: Node | null =
        container.nodeType === Node.TEXT_NODE
          ? container.parentElement
          : (container as Element);

      // Walk up the DOM tree to find a heading
      let targetHeadingInEditor: Element | null = null;
      while (cursorElement && cursorElement !== editorElement) {
        if (cursorElement.nodeType === Node.ELEMENT_NODE) {
          const tagName = (cursorElement as Element).tagName;
          if (["H1", "H2", "H3", "H4", "H5", "H6"].includes(tagName)) {
            targetHeadingInEditor = cursorElement as Element;
            break;
          }
        }
        cursorElement = cursorElement.parentElement;
      }

      // Get all headings from the actual editor
      const editorHeadings = Array.from(
        editorElement.querySelectorAll("h1, h2, h3, h4, h5, h6")
      );

      if (editorHeadings.length === 0) {
        // No headings, treat entire document as one section
        return {
          heading: null,
          headingIndex: -1,
          content: editorElement.innerHTML,
          startOffset: 0,
          endOffset: editorElement.innerHTML.length,
          nextHeading: null,
        };
      }

      // Find which section contains the cursor
      let targetHeading: Element | null = null;
      let targetIndex = -1;

      // If cursor is in a heading, use that
      if (targetHeadingInEditor) {
        targetHeading = targetHeadingInEditor;
        targetIndex = editorHeadings.indexOf(targetHeading);
      } else {
        // Find the previous heading by comparing positions
        const cursorRange = range.cloneRange();
        cursorRange.collapse(true);

        for (let i = editorHeadings.length - 1; i >= 0; i--) {
          const headingRange = document.createRange();
          headingRange.selectNode(editorHeadings[i]);
          headingRange.collapse(false);

          if (
            cursorRange.compareBoundaryPoints(
              Range.START_TO_END,
              headingRange
            ) >= 0
          ) {
            targetHeading = editorHeadings[i];
            targetIndex = i;
            break;
          }
        }

        // If cursor is before first heading, use first heading
        if (!targetHeading && editorHeadings.length > 0) {
          targetHeading = editorHeadings[0];
          targetIndex = 0;
        }
      }

      if (!targetHeading) return null;

      // Extract section content from the actual editor DOM
      const nextHeading = editorHeadings[targetIndex + 1] || null;
      let sectionContent = targetHeading.outerHTML;

      let sectionElement: Element | null = targetHeading.nextElementSibling;
      while (sectionElement && sectionElement !== nextHeading) {
        sectionContent += sectionElement.outerHTML;
        sectionElement = sectionElement.nextElementSibling;
      }

      // Calculate offsets in original HTML
      const fullHTML = editorElement.innerHTML;
      const headingHTML = targetHeading.outerHTML;
      const startOffset = fullHTML.indexOf(headingHTML);

      let endOffset = startOffset + sectionContent.length;
      if (nextHeading) {
        const nextHeadingHTML = nextHeading.outerHTML;
        const nextOffset = fullHTML.indexOf(nextHeadingHTML, startOffset);
        if (nextOffset !== -1) {
          endOffset = nextOffset;
        }
      } else {
        endOffset = fullHTML.length;
      }

      return {
        heading: targetHeading,
        headingIndex: targetIndex,
        content: sectionContent,
        startOffset,
        endOffset,
        nextHeading,
      };
    },
    []
  );

  // Utility: Extract section context (previous, current, next)
  const extractSectionContext = useCallback(
    (html: string, section: DocumentSection): SectionContext | null => {
      const tempDiv = document.createElement("div");
      tempDiv.innerHTML = html;
      const headings = Array.from(
        tempDiv.querySelectorAll("h1, h2, h3, h4, h5, h6")
      );

      if (section.headingIndex === -1) {
        // No headings, return full content as current section
        return {
          currentSection: html,
          sectionHeading: "",
        };
      }

      const currentHeading = headings[section.headingIndex];
      if (!currentHeading) return null;

      const sectionHeading = currentHeading.textContent || "";

      // Extract previous section if exists
      let previousSection: string | undefined;
      if (section.headingIndex > 0) {
        const prevHeading = headings[section.headingIndex - 1];
        let prevContent = prevHeading.outerHTML;
        let currentElement: Element | null = prevHeading.nextElementSibling;
        while (currentElement && currentElement !== currentHeading) {
          prevContent += currentElement.outerHTML;
          currentElement = currentElement.nextElementSibling;
        }
        previousSection = prevContent;
      }

      // Extract next section if exists
      let nextSection: string | undefined;
      if (section.headingIndex < headings.length - 1) {
        const nextHeading = headings[section.headingIndex + 1];
        let nextContent = nextHeading.outerHTML;
        let currentElement: Element | null = nextHeading.nextElementSibling;
        const nextNextHeading = headings[section.headingIndex + 2] || null;
        while (currentElement && currentElement !== nextNextHeading) {
          nextContent += currentElement.outerHTML;
          currentElement = currentElement.nextElementSibling;
        }
        nextSection = nextContent;
      }

      return {
        previousSection,
        currentSection: section.content,
        nextSection,
        sectionHeading,
      };
    },
    []
  );

  // Utility: Merge regenerated section back into full document
  const mergeSectionIntoDocument = useCallback(
    (
      fullHTML: string,
      section: DocumentSection,
      regeneratedSection: string
    ): string => {
      if (section.headingIndex === -1) {
        // No headings, replace entire document
        return regeneratedSection;
      }

      // Find the section boundaries in the HTML
      const tempDiv = document.createElement("div");
      tempDiv.innerHTML = fullHTML;
      const headings = Array.from(
        tempDiv.querySelectorAll("h1, h2, h3, h4, h5, h6")
      );

      // Extract the heading text from the regenerated section to match it
      const regeneratedDiv = document.createElement("div");
      regeneratedDiv.innerHTML = regeneratedSection;
      const regeneratedHeading = regeneratedDiv.querySelector(
        "h1, h2, h3, h4, h5, h6"
      );
      const regeneratedHeadingText =
        regeneratedHeading?.textContent?.trim() || "";

      // Check if this section exists in the document
      let targetHeading: Element | null = null;
      let targetIndex = -1;

      if (section.headingIndex < headings.length) {
        // Section exists at this index - use it
        targetHeading = headings[section.headingIndex];
        targetIndex = section.headingIndex;
      } else {
        // New section - try to find where to insert it by matching heading text
        // or insert at the end
        if (regeneratedHeadingText) {
          // Try to find a matching heading by text
          for (let i = 0; i < headings.length; i++) {
            if (headings[i].textContent?.trim() === regeneratedHeadingText) {
              targetHeading = headings[i];
              targetIndex = i;
              break;
            }
          }
        }

        // If still not found, it's a new section - we'll insert it at the end
        if (!targetHeading) {
          targetIndex = headings.length; // Will insert at end
        }
      }

      // Reconstruct HTML by replacing or inserting the section
      let result = "";
      let currentElement: Element | null = tempDiv.firstElementChild;
      let inserted = false;

      // If inserting at the end (new section), append it
      if (targetIndex >= headings.length) {
        result = fullHTML + regeneratedSection;
        return result;
      }

      // Replace existing section
      if (targetHeading) {
        while (currentElement) {
          if (currentElement === targetHeading) {
            // Replace existing section
            result += regeneratedSection;
            inserted = true;
            // Skip to next heading
            const nextHeading = headings[targetIndex + 1] || null;
            while (currentElement && currentElement !== nextHeading) {
              currentElement = currentElement.nextElementSibling;
            }
          } else {
            result += currentElement.outerHTML;
            currentElement = currentElement.nextElementSibling;
          }
        }
      } else {
        // New section - need to insert it at the correct position
        // Find the position based on outline structure
        // For now, insert at the end if we can't find the right position
        result = fullHTML + regeneratedSection;
        return result;
      }

      // If we still haven't inserted (shouldn't happen, but safety check)
      if (!inserted) {
        result += regeneratedSection;
      }

      return result;
    },
    []
  );

  // Call ChatGPT API with streaming
  const callChatGPT = useCallback(
    async (
      text: string,
      mode: "outline-to-document" | "document-to-outline",
      onChunk: (chunk: string) => void,
      sectionContext?: SectionContext
    ) => {
      try {
        const response = await fetch("/api/chatgpt", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ text, mode, sectionContext }),
        });

        if (!response.ok) {
          throw new Error("Failed to call ChatGPT API");
        }

        const reader = response.body?.getReader();
        const decoder = new TextDecoder();
        let fullContent = "";

        if (!reader) {
          throw new Error("No response body");
        }

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          const chunk = decoder.decode(value);
          const lines = chunk.split("\n");

          for (const line of lines) {
            if (line.startsWith("data: ")) {
              const data = line.slice(6);
              if (data === "[DONE]") {
                return fullContent;
              }

              try {
                const json = JSON.parse(data);
                const content = json.content || "";
                if (content) {
                  fullContent += content;
                  onChunk(fullContent);
                }
              } catch (e) {
                // Skip invalid JSON
              }
            }
          }
        }

        return fullContent;
      } catch (error) {
        console.error("ChatGPT API error:", error);
        throw error;
      }
    },
    []
  );

  // Sync document changes to outline
  const syncDocumentToOutline = useCallback(
    async (documentText: string, isFullSync: boolean = false) => {
      if (!documentText.trim() || isSyncingFromOutlineRef.current) return;

      isSyncingFromDocumentRef.current = true;
      setIsSyncing(true);
      try {
        let outlineText = "";
        let sectionContext: SectionContext | undefined;

        // Try to detect which section was edited
        if (!isFullSync && editorRef.current) {
          const section = getCurrentSection(editorRef.current);
          if (section) {
            sectionContext =
              extractSectionContext(documentText, section) || undefined;

            // Get current outline to merge into
            const currentOutline =
              outlineEditorRef.current?.innerHTML || outlineContent || "";

            if (sectionContext && currentOutline) {
              // Regenerate only the section
              const plainText = document.createElement("div");
              plainText.innerHTML = sectionContext.currentSection;
              const sectionText =
                plainText.textContent || plainText.innerText || "";

              const regeneratedSection = await callChatGPT(
                sectionText,
                "document-to-outline",
                (chunk) => {
                  // Merge the regenerated section into the full outline
                  const tempDiv = document.createElement("div");
                  tempDiv.innerHTML = currentOutline;
                  const headings = Array.from(
                    tempDiv.querySelectorAll("h1, h2, h3, h4, h5, h6")
                  );

                  // Find corresponding section in outline
                  if (section.headingIndex < headings.length) {
                    const targetHeading = headings[section.headingIndex];
                    const nextHeading =
                      headings[section.headingIndex + 1] || null;

                    // Merge the chunk into the outline
                    let mergedOutline = "";
                    let currentElement: Element | null =
                      tempDiv.firstElementChild;

                    while (currentElement) {
                      if (currentElement === targetHeading) {
                        mergedOutline += chunk;
                        while (
                          currentElement &&
                          currentElement !== nextHeading
                        ) {
                          currentElement = currentElement.nextElementSibling;
                        }
                      } else {
                        mergedOutline += currentElement.outerHTML;
                        currentElement = currentElement.nextElementSibling;
                      }
                    }

                    setOutlineContent(mergedOutline);
                    if (outlineEditorRef.current) {
                      outlineEditorRef.current.innerHTML = mergedOutline;
                    }
                    if (onOutlineChange) {
                      onOutlineChange(mergedOutline);
                    }
                  }
                },
                sectionContext
              );

              // Final merge
              const tempDiv = document.createElement("div");
              tempDiv.innerHTML = currentOutline;
              const headings = Array.from(
                tempDiv.querySelectorAll("h1, h2, h3, h4, h5, h6")
              );

              if (section.headingIndex < headings.length) {
                const targetHeading = headings[section.headingIndex];
                const nextHeading = headings[section.headingIndex + 1] || null;

                let mergedOutline = "";
                let currentElement: Element | null = tempDiv.firstElementChild;

                while (currentElement) {
                  if (currentElement === targetHeading) {
                    mergedOutline += regeneratedSection;
                    while (currentElement && currentElement !== nextHeading) {
                      currentElement = currentElement.nextElementSibling;
                    }
                  } else {
                    mergedOutline += currentElement.outerHTML;
                    currentElement = currentElement.nextElementSibling;
                  }
                }

                outlineText = mergedOutline;
              } else {
                outlineText = regeneratedSection;
              }
            }
          }
        }

        // Fallback to full sync if section detection failed or isFullSync is true
        if (!outlineText) {
          const plainText = document.createElement("div");
          plainText.innerHTML = documentText;
          const textContent =
            plainText.textContent || plainText.innerText || "";

          outlineText = await callChatGPT(
            textContent,
            "document-to-outline",
            (chunk) => {
              setOutlineContent(chunk);
              if (outlineEditorRef.current) {
                outlineEditorRef.current.innerHTML = chunk;
              }
              if (onOutlineChange) {
                onOutlineChange(chunk);
              }
            }
          );
        }

        setOutlineContent(outlineText);

        if (outlineEditorRef.current) {
          outlineEditorRef.current.innerHTML = outlineText;
        }

        if (onOutlineChange) {
          onOutlineChange(outlineText);
        }

        lastSyncedOutlineRef.current = outlineText;
        lastContentSnapshotRef.current = documentText;
      } catch (error) {
        console.error("Failed to sync document to outline:", error);
      } finally {
        setIsSyncing(false);
        setTimeout(() => {
          isSyncingFromDocumentRef.current = false;
        }, 100);
      }
    },
    [
      callChatGPT,
      getCurrentSection,
      extractSectionContext,
      outlineContent,
      onOutlineChange,
    ]
  );

  // Sync outline changes to document
  const syncOutlineToDocument = useCallback(
    async (outlineText: string, isFullSync: boolean = false) => {
      if (!outlineText.trim() || isSyncingFromDocumentRef.current) return;

      isSyncingFromOutlineRef.current = true;
      setIsSyncing(true);
      try {
        let documentText: string | null = null;
        let sectionContext: SectionContext | undefined;

        // Try to detect which section was edited (only if not forcing full sync)
        if (!isFullSync && outlineEditorRef.current) {
          const section = getCurrentSection(outlineEditorRef.current);
          if (section) {
            sectionContext =
              extractSectionContext(outlineText, section) || undefined;

            // Get current document to merge into
            const currentDocument =
              editorRef.current?.innerHTML || content || "";

            // Check if this is a new section (doesn't exist in document yet)
            const docDiv = document.createElement("div");
            docDiv.innerHTML = currentDocument;
            const docHeadings = Array.from(
              docDiv.querySelectorAll("h1, h2, h3, h4, h5, h6")
            );
            const isNewSection = section.headingIndex >= docHeadings.length;

            if (
              sectionContext &&
              currentDocument &&
              currentDocument.trim() !== ""
            ) {
              try {
                // Regenerate only the section
                const plainText = document.createElement("div");
                plainText.innerHTML = sectionContext.currentSection;
                const sectionText =
                  plainText.textContent || plainText.innerText || "";

                if (sectionText.trim()) {
                  const regeneratedSection = await callChatGPT(
                    sectionText,
                    "outline-to-document",
                    (chunk) => {
                      // Merge the regenerated section into the full document
                      const mergedDoc = mergeSectionIntoDocument(
                        currentDocument,
                        section,
                        chunk
                      );

                      if (editorRef.current) {
                        editorRef.current.innerHTML = mergedDoc;
                      }
                      onChange(mergedDoc);
                    },
                    sectionContext
                  );

                  // Final merge
                  documentText = mergeSectionIntoDocument(
                    currentDocument,
                    section,
                    regeneratedSection
                  );

                  // If it's a new section and merge didn't work properly, use full sync
                  if (isNewSection && documentText === currentDocument) {
                    documentText = null; // Force full sync
                  }
                }
              } catch (sectionError) {
                console.error(
                  "Section-based sync failed, falling back to full sync:",
                  sectionError
                );
                // Fall through to full sync
                documentText = null;
              }
            }
          }
        }

        // Fallback to full sync if section detection failed or isFullSync is true
        if (!documentText) {
          const plainText = document.createElement("div");
          plainText.innerHTML = outlineText;
          const textContent =
            plainText.textContent || plainText.innerText || "";

          documentText = await callChatGPT(
            textContent,
            "outline-to-document",
            (chunk) => {
              if (editorRef.current) {
                editorRef.current.innerHTML = chunk;
              }
              onChange(chunk);
            }
          );
        }

        if (documentText && editorRef.current) {
          editorRef.current.innerHTML = documentText;
        }
        if (documentText) {
          onChange(documentText);
        }
        lastSyncedOutlineRef.current = outlineText;
        lastOutlineSnapshotRef.current = outlineText;
      } catch (error) {
        console.error("Failed to sync outline to document:", error);
      } finally {
        setIsSyncing(false);
        setTimeout(() => {
          isSyncingFromOutlineRef.current = false;
        }, 100);
      }
    },
    [
      callChatGPT,
      onChange,
      content,
      getCurrentSection,
      extractSectionContext,
      mergeSectionIntoDocument,
    ]
  );

  useEffect(() => {
    // Only update document editor when in writing mode or when content changes
    if (
      mode === "writing" &&
      editorRef.current &&
      editorRef.current.innerHTML !== content
    ) {
      editorRef.current.innerHTML = content;
    }
  }, [content, mode]);

  // Initialize outline content when switching to outline mode
  useEffect(() => {
    if (mode === "outline") {
      // Ensure document panel shows existing content
      if (
        editorRef.current &&
        content &&
        editorRef.current.innerHTML !== content
      ) {
        editorRef.current.innerHTML = content;
      }

      // Initialize outline content if needed
      // Use setTimeout to ensure DOM is ready after React re-render
      setTimeout(() => {
        if (outlineEditorRef.current) {
          // Ensure parent container is empty (defensive check)
          const parentElement = outlineEditorRef.current.parentElement;
          if (parentElement && parentElement.textContent?.trim()) {
            // Clear any content that might have leaked to parent
            const childNodes = Array.from(parentElement.childNodes);
            childNodes.forEach((node) => {
              if (
                node !== outlineEditorRef.current &&
                node.nodeType === Node.TEXT_NODE
              ) {
                parentElement.removeChild(node);
              }
            });
          }

          // Always clear outline editor first to prevent any document content from showing
          const currentOutlineHTML = outlineEditorRef.current.innerHTML;

          // Check if outline editor contains document content and clear it
          if (content && content.trim() !== "") {
            // Check if the outline editor has the same content as the document
            if (currentOutlineHTML === content) {
              outlineEditorRef.current.innerHTML = "";
            } else if (currentOutlineHTML.length > 0) {
              // Check if it contains a significant portion of document content
              const docPreview = content.substring(
                0,
                Math.min(100, content.length)
              );
              if (
                currentOutlineHTML.includes(docPreview) &&
                !currentOutlineHTML.includes("<h1") &&
                !currentOutlineHTML.includes("<h2") &&
                !currentOutlineHTML.includes("<ul")
              ) {
                // Likely document content, clear it
                outlineEditorRef.current.innerHTML = "";
              }
            }
          }

          // If we have saved outline, use it
          if (savedOutline && savedOutline.trim() !== "") {
            if (outlineEditorRef.current.innerHTML !== savedOutline) {
              outlineEditorRef.current.innerHTML = savedOutline;
            }
            setOutlineContent(savedOutline);
            lastSyncedOutlineRef.current = savedOutline;
          } else if (outlineContent && outlineContent.trim() !== "") {
            // If we have outline content in state, use it
            if (outlineEditorRef.current.innerHTML !== outlineContent) {
              outlineEditorRef.current.innerHTML = outlineContent;
            }
            lastSyncedOutlineRef.current = outlineContent;
          } else if (content && content.trim() !== "") {
            // Only generate if we don't have a saved outline and content exists
            // Ensure outline editor is empty before generating
            outlineEditorRef.current.innerHTML = "";
            syncDocumentToOutline(content, true); // Full sync on initial load
          } else {
            // If no content, ensure outline editor is empty
            outlineEditorRef.current.innerHTML = "";
          }
        }
      }, 0);
    } else {
      // When switching away from outline mode, ensure outline editor is not showing document content
      if (outlineEditorRef.current && content) {
        const currentOutlineHTML = outlineEditorRef.current.innerHTML;
        if (currentOutlineHTML === content) {
          outlineEditorRef.current.innerHTML = "";
        }
      }
    }
  }, [mode, content, savedOutline, outlineContent, syncDocumentToOutline]);

  // Sync document when switching from outline mode to writing mode
  useEffect(() => {
    if (mode === "writing") {
      // Clear any pending outline sync timeout since we're switching modes
      if (outlineSyncTimeoutRef.current) {
        clearTimeout(outlineSyncTimeoutRef.current);
        outlineSyncTimeoutRef.current = null;
      }

      // Get current outline content from the editor
      const currentOutline = outlineEditorRef.current?.innerHTML || "";

      // If we have outline content and it's different from what we last synced,
      // trigger immediate sync from outline to document
      if (
        currentOutline &&
        currentOutline.trim() !== "" &&
        currentOutline !== lastSyncedOutlineRef.current &&
        !isSyncingFromOutlineRef.current
      ) {
        // Check if this is a significant change (full sync) or just a section edit
        const isSignificantChange =
          !lastSyncedOutlineRef.current ||
          Math.abs(
            currentOutline.length - lastSyncedOutlineRef.current.length
          ) >
            lastSyncedOutlineRef.current.length * 0.5; // More than 50% change

        // Trigger sync from outline to document
        syncOutlineToDocument(currentOutline, isSignificantChange);
      }
    }
  }, [mode, syncOutlineToDocument]);

  // Cleanup timeouts on unmount
  useEffect(() => {
    return () => {
      if (documentSyncTimeoutRef.current) {
        clearTimeout(documentSyncTimeoutRef.current);
      }
      if (outlineSyncTimeoutRef.current) {
        clearTimeout(outlineSyncTimeoutRef.current);
      }
    };
  }, []);

  // Extract outline from content (headings and their text)
  useEffect(() => {
    if (!content) {
      setOutline([]);
      return;
    }

    const tempDiv = document.createElement("div");
    tempDiv.innerHTML = content;
    const headings = tempDiv.querySelectorAll("h1, h2, h3, h4, h5, h6");

    const outlineItems: OutlineItem[] = Array.from(headings).map(
      (heading, index) => {
        const level = parseInt(heading.tagName.charAt(1));
        const text = heading.textContent || "";

        // Get content between this heading and the next heading
        let nextHeading = headings[index + 1];
        let currentElement: Element | null = heading.nextElementSibling;
        let preview = "";
        let bulletPoints: string[] = [];

        // Collect all content until next heading
        while (currentElement && currentElement !== nextHeading) {
          if (currentElement.tagName === "P") {
            const text = currentElement.textContent || "";
            if (!preview) {
              preview = text;
            }
          } else if (
            currentElement.tagName === "UL" ||
            currentElement.tagName === "OL"
          ) {
            // Extract bullet points
            const items = currentElement.querySelectorAll("li");
            bulletPoints = Array.from(items)
              .map((li) => li.textContent || "")
              .slice(0, 3);
          }
          currentElement = currentElement.nextElementSibling;
        }

        return {
          level,
          text,
          preview:
            preview.substring(0, 200) + (preview.length > 200 ? "..." : ""),
          bullets: bulletPoints,
        };
      }
    );

    setOutline(outlineItems);
  }, [content]);

  const handleInput = () => {
    if (editorRef.current) {
      const newContent = editorRef.current.innerHTML;
      onChange(newContent);

      // Debounce sync to outline when in outline mode
      if (mode === "outline") {
        if (documentSyncTimeoutRef.current) {
          clearTimeout(documentSyncTimeoutRef.current);
        }
        documentSyncTimeoutRef.current = setTimeout(() => {
          syncDocumentToOutline(newContent);
        }, 4000);
      }
    }
  };

  const handleOutlineInput = useCallback(
    (newOutlineContent: string) => {
      setOutlineContent(newOutlineContent);

      // Save outline
      if (onOutlineChange) {
        onOutlineChange(newOutlineContent);
      }

      // Debounce sync to document
      if (outlineSyncTimeoutRef.current) {
        clearTimeout(outlineSyncTimeoutRef.current);
      }
      outlineSyncTimeoutRef.current = setTimeout(() => {
        // Check if this is a significant change (full sync) or just a section edit
        const isSignificantChange =
          !lastSyncedOutlineRef.current ||
          Math.abs(
            newOutlineContent.length - lastSyncedOutlineRef.current.length
          ) >
            lastSyncedOutlineRef.current.length * 0.5; // More than 50% change

        syncOutlineToDocument(newOutlineContent, isSignificantChange);
      }, 4000);
    },
    [onOutlineChange, syncOutlineToDocument]
  );

  const execCommand = (command: string, value: string | null = null) => {
    document.execCommand(command, false, value || undefined);
    editorRef.current?.focus();
    handleInput();
  };

  const isCommandActive = (command: string): boolean => {
    return document.queryCommandState(command);
  };

  const canUndo = (): boolean => {
    return document.queryCommandEnabled("undo");
  };

  const canRedo = (): boolean => {
    return document.queryCommandEnabled("redo");
  };

  const handleUndo = () => {
    document.execCommand("undo");
    editorRef.current?.focus();
    handleInput();
  };

  const handleRedo = () => {
    document.execCommand("redo");
    editorRef.current?.focus();
    handleInput();
  };

  return (
    <div className="flex flex-col h-full">
      {/* Toolbar */}
      <div className="bg-white border border-border border-t-0 border-l-0 border-r-0 px-[18px] py-[12px] flex items-center gap-4">
        <span className="text-[14px] text-[#0a0802] font-normal whitespace-nowrap">
          File
        </span>

        <div className="w-[1px] h-[22px] bg-[#d6d7d4]" />

        <Button
          variant="ghost"
          size="icon"
          onClick={handleUndo}
          disabled={!canUndo()}
          title="Undo (Ctrl+Z)"
          className="w-8 h-8 p-0 hover:bg-background cursor-pointer disabled:opacity-30"
        >
          <ArrowNarrowLeft className="w-[18px] h-[18px]" />
        </Button>

        <Button
          variant="ghost"
          size="icon"
          onClick={handleRedo}
          disabled={!canRedo()}
          title="Redo (Ctrl+Y)"
          className="w-8 h-8 p-0 hover:bg-background cursor-pointer disabled:opacity-30"
        >
          <ArrowNarrowRight className="w-[18px] h-[18px]" />
        </Button>

        <div className="w-[1px] h-[22px] bg-[#d6d7d4]" />

        <Select
          defaultValue="p"
          onValueChange={(value) => execCommand("formatBlock", value)}
        >
          <SelectTrigger className="w-auto h-auto border-none shadow-none bg-transparent p-0 text-[14px] text-[#0a0802] font-normal focus:ring-0">
            <SelectValue placeholder="Normal text" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="p">Normal text</SelectItem>
            <SelectItem value="h1">Heading 1</SelectItem>
            <SelectItem value="h2">Heading 2</SelectItem>
            <SelectItem value="h3">Heading 3</SelectItem>
          </SelectContent>
        </Select>

        <div className="w-[1px] h-[22px] bg-[#d6d7d4]" />

        <Button
          variant="ghost"
          size="icon"
          onClick={() => execCommand("bold")}
          title="Bold"
          className="w-8 h-8 p-0 hover:bg-background cursor-pointer"
        >
          <Bold01 className="w-[18px] h-[18px]" />
        </Button>

        <Button
          variant="ghost"
          size="icon"
          onClick={() => execCommand("italic")}
          title="Italic"
          className="w-8 h-8 p-0 hover:bg-background cursor-pointer"
        >
          <Italic01 className="w-[18px] h-[18px]" />
        </Button>

        <Button
          variant="ghost"
          size="icon"
          onClick={() => execCommand("underline")}
          title="Underline"
          className="w-8 h-8 p-0 hover:bg-background cursor-pointer"
        >
          <Underline01 className="w-[18px] h-[18px]" />
        </Button>

        <div className="w-[1px] h-[22px] bg-[#d6d7d4]" />

        <Button
          variant="ghost"
          size="icon"
          onClick={() => execCommand("insertUnorderedList")}
          title="Bullet List"
          className="w-8 h-8 p-0 hover:bg-background cursor-pointer"
        >
          <List className="w-[18px] h-[18px]" />
        </Button>

        <Button
          variant="ghost"
          size="icon"
          onClick={() => execCommand("insertOrderedList")}
          title="Numbered List"
          className="w-8 h-8 p-0 hover:bg-background cursor-pointer"
        >
          <List className="w-[18px] h-[18px]" />
        </Button>

        <div className="w-[1px] h-[22px] bg-[#d6d7d4]" />

        <Button
          variant="ghost"
          size="icon"
          onClick={() => {
            const url = prompt("Enter URL:");
            if (url) execCommand("createLink", url);
          }}
          title="Link"
          className="w-8 h-8 p-0 hover:bg-background cursor-pointer"
        >
          <Link01 className="w-[18px] h-[18px]" />
        </Button>

        <div className="flex-1" />

        <button
          onClick={() => setMode("writing")}
          className="flex items-center gap-2 cursor-pointer hover:opacity-80 transition-opacity"
        >
          <Feather
            className={`w-5 h-5 ${
              mode === "writing" ? "text-black" : "text-[#abaca9]"
            }`}
          />
          <span
            className={`text-[14px] font-normal ${
              mode === "writing" ? "text-black" : "text-[#abaca9]"
            }`}
          >
            Writing
          </span>
        </button>

        <button
          onClick={() => setMode("outline")}
          className="flex items-center gap-2 cursor-pointer hover:opacity-80 transition-opacity"
        >
          <List
            className={`w-[18px] h-[18px] ${
              mode === "outline" ? "text-black" : "text-[#abaca9]"
            }`}
          />
          <span
            className={`text-[14px] font-normal ${
              mode === "outline" ? "text-black" : "text-[#abaca9]"
            }`}
          >
            Outline
          </span>
        </button>
      </div>

      {/* Editor Content */}
      {mode === "writing" ? (
        <div className="flex-1 overflow-auto bg-white border border-[#d6d7d4] border-t-0 border-l-0 border-r-0">
          <div
            ref={editorRef}
            contentEditable
            onInput={handleInput}
            onFocus={() => setIsFocused(true)}
            onBlur={() => setIsFocused(false)}
            className="min-h-full pb-[96px] pl-[80px] pr-[96px] pt-[80px] focus:outline-none"
            style={{
              fontFamily: "var(--font-sans)",
            }}
            onKeyDown={(e) => {
              // Handle undo/redo keyboard shortcuts
              if ((e.ctrlKey || e.metaKey) && e.key === "z" && !e.shiftKey) {
                e.preventDefault();
                handleUndo();
                return;
              }
              if (
                (e.ctrlKey || e.metaKey) &&
                (e.key === "y" || (e.key === "z" && e.shiftKey))
              ) {
                e.preventDefault();
                handleRedo();
                return;
              }

              // Ensure Enter key creates new list items properly
              if (e.key === "Enter" && !e.shiftKey) {
                const selection = window.getSelection();
                if (selection && selection.rangeCount > 0) {
                  const range = selection.getRangeAt(0);
                  const node = range.startContainer;

                  // Check if we're in a list
                  let listElement =
                    node.nodeType === Node.ELEMENT_NODE
                      ? (node as Element).closest("ul, ol")
                      : node.parentElement?.closest("ul, ol") || null;

                  if (listElement) {
                    // If at end of list item, create new list item
                    const listItem =
                      node.nodeType === Node.ELEMENT_NODE
                        ? (node as Element).closest("li")
                        : node.parentElement?.closest("li") || null;

                    if (listItem) {
                      const isAtEnd =
                        range.startOffset === (node.textContent?.length || 0);
                      if (
                        isAtEnd &&
                        listItem === listElement.lastElementChild
                      ) {
                        // Allow default behavior to create new list item
                        return;
                      }
                    }
                  }
                }
              }
            }}
            suppressContentEditableWarning
          />
        </div>
      ) : (
        <div className="flex-1 flex overflow-hidden bg-white border border-[#d6d7d4] border-t-0 border-l-0 border-r-0">
          {/* Outline Panel */}
          <OutlinePanel
            ref={outlineEditorRef}
            content={outlineContent}
            onChange={handleOutlineInput}
            isSyncing={isSyncing}
            onFocus={() => setIsFocused(true)}
            onBlur={() => setIsFocused(false)}
            key={`outline-${mode}-${savedOutline ? "saved" : "new"}`}
          />

          {/* Divider */}
          <div className="w-[1px] bg-[#d6d7d4]" />

          {/* Document Panel */}
          <div className="flex-1 overflow-auto bg-white p-[96px]">
            <div
              ref={editorRef}
              contentEditable
              onInput={handleInput}
              onFocus={() => setIsFocused(true)}
              onBlur={() => setIsFocused(false)}
              className="min-h-full focus:outline-none"
              style={{
                fontFamily: "var(--font-sans)",
              }}
              onKeyDown={(e) => {
                // Handle undo/redo keyboard shortcuts
                if ((e.ctrlKey || e.metaKey) && e.key === "z" && !e.shiftKey) {
                  e.preventDefault();
                  handleUndo();
                  return;
                }
                if (
                  (e.ctrlKey || e.metaKey) &&
                  (e.key === "y" || (e.key === "z" && e.shiftKey))
                ) {
                  e.preventDefault();
                  handleRedo();
                  return;
                }

                // Ensure Enter key creates new list items properly
                if (e.key === "Enter" && !e.shiftKey) {
                  const selection = window.getSelection();
                  if (selection && selection.rangeCount > 0) {
                    const range = selection.getRangeAt(0);
                    const node = range.startContainer;

                    // Check if we're in a list
                    let listElement =
                      node.nodeType === Node.ELEMENT_NODE
                        ? (node as Element).closest("ul, ol")
                        : node.parentElement?.closest("ul, ol") || null;

                    if (listElement) {
                      // If at end of list item, create new list item
                      const listItem =
                        node.nodeType === Node.ELEMENT_NODE
                          ? (node as Element).closest("li")
                          : node.parentElement?.closest("li") || null;

                      if (listItem) {
                        const isAtEnd =
                          range.startOffset === (node.textContent?.length || 0);
                        if (
                          isAtEnd &&
                          listItem === listElement.lastElementChild
                        ) {
                          // Allow default behavior to create new list item
                          return;
                        }
                      }
                    }
                  }
                }
              }}
              suppressContentEditableWarning
            />
          </div>
        </div>
      )}
    </div>
  );
}
