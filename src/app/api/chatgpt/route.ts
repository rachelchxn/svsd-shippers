import { NextRequest } from "next/server";

interface SectionContext {
  previousSection?: string;
  currentSection: string;
  nextSection?: string;
  sectionHeading: string;
}

export async function POST(request: NextRequest) {
  try {
    const { text, mode, sectionContext } = await request.json();

    if (!text || !mode) {
      return new Response(
        JSON.stringify({ error: "Text and mode are required" }),
        {
          status: 400,
          headers: { "Content-Type": "application/json" },
        }
      );
    }

    const apiKey = process.env.OPENAI_API_KEY;
    if (!apiKey) {
      return new Response(
        JSON.stringify({ error: "OpenAI API key not configured" }),
        {
          status: 500,
          headers: { "Content-Type": "application/json" },
        }
      );
    }

    // Determine the prompt based on mode
    let systemPrompt = "";
    let userPrompt = "";

    if (mode === "outline-to-document") {
      // Convert outline notes to polished writing
      systemPrompt =
        "You are a writing assistant. Convert outline notes and bullet points into polished, well-written HTML paragraphs. Only use the notes available and do not make up any information. Return valid HTML with proper structure. Use <h1>, <h2>, <h3> for headings, <p> for paragraphs, and <ul>/<li> for lists. Maintain the structure and meaning, but expand the ideas into flowing prose. Keep the same headings and structure.";

      if (sectionContext) {
        // Section-based regeneration with context
        let contextPrompt = `Convert this section of outline notes into polished HTML writing.\n\n`;

        if (sectionContext.previousSection) {
          // Strip HTML tags for context (simple regex approach for server-side)
          const prevText = sectionContext.previousSection
            .replace(/<[^>]*>/g, " ")
            .replace(/\s+/g, " ")
            .trim();
          contextPrompt += `Previous section (for context only, do not regenerate):\n${prevText.substring(
            0,
            300
          )}...\n\n`;
        }

        contextPrompt += `Section to convert (heading: "${sectionContext.sectionHeading}"):\n${text}\n\n`;

        if (sectionContext.nextSection) {
          // Strip HTML tags for context
          const nextText = sectionContext.nextSection
            .replace(/<[^>]*>/g, " ")
            .replace(/\s+/g, " ")
            .trim();
          contextPrompt += `Next section (for context only, do not regenerate):\n${nextText.substring(
            0,
            300
          )}...\n\n`;
        }

        contextPrompt += `Return only the HTML for the section being converted (starting with the heading), no markdown or explanations. Maintain consistency with the surrounding sections.`;
        userPrompt = contextPrompt;
      } else {
        userPrompt = `Convert these outline notes into polished HTML writing:\n\n${text}\n\nReturn only the HTML content, no markdown or explanations.`;
      }
    } else if (mode === "document-to-outline") {
      // Convert polished writing to outline notes
      systemPrompt =
        "You are a writing assistant. Convert polished writing into concise outline notes with bullet points. Only use the writing available and do not make up any information. Return valid HTML with <h1>, <h2>, <h3> for headings and <ul>/<li> for bullet points. Extract key ideas and create a structured outline.";

      if (sectionContext) {
        // Section-based regeneration with context
        let contextPrompt = `Convert this section of polished writing into outline notes.\n\n`;

        if (sectionContext.previousSection) {
          // Strip HTML tags for context (simple regex approach for server-side)
          const prevText = sectionContext.previousSection
            .replace(/<[^>]*>/g, " ")
            .replace(/\s+/g, " ")
            .trim();
          contextPrompt += `Previous section (for context only, do not regenerate):\n${prevText.substring(
            0,
            300
          )}...\n\n`;
        }

        contextPrompt += `Section to convert (heading: "${sectionContext.sectionHeading}"):\n${text}\n\n`;

        if (sectionContext.nextSection) {
          // Strip HTML tags for context
          const nextText = sectionContext.nextSection
            .replace(/<[^>]*>/g, " ")
            .replace(/\s+/g, " ")
            .trim();
          contextPrompt += `Next section (for context only, do not regenerate):\n${nextText.substring(
            0,
            300
          )}...\n\n`;
        }

        contextPrompt += `Return only the HTML for the section being converted (starting with the heading), no markdown or explanations. Maintain consistency with the surrounding sections.`;
        userPrompt = contextPrompt;
      } else {
        userPrompt = `Convert this writing into HTML outline notes with bullet points:\n\n${text}\n\nReturn only the HTML content, no markdown or explanations.`;
      }
    } else {
      return new Response(JSON.stringify({ error: "Invalid mode" }), {
        status: 400,
        headers: { "Content-Type": "application/json" },
      });
    }

    const response = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: "gpt-4o-mini",
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userPrompt },
        ],
        temperature: 0.7,
        max_tokens: 2000,
        stream: true,
      }),
    });

    if (!response.ok) {
      const error = await response.json();
      return new Response(
        JSON.stringify({ error: error.error?.message || "OpenAI API error" }),
        {
          status: response.status,
          headers: { "Content-Type": "application/json" },
        }
      );
    }

    // Create a readable stream to forward the OpenAI stream
    const stream = new ReadableStream({
      async start(controller) {
        const reader = response.body?.getReader();
        const decoder = new TextDecoder();
        let isClosed = false;

        if (!reader) {
          controller.close();
          return;
        }

        const closeController = () => {
          if (!isClosed) {
            isClosed = true;
            try {
              controller.close();
            } catch (e) {
              // Controller may already be closed, ignore
            }
          }
        };

        try {
          while (true) {
            const { done, value } = await reader.read();
            if (done) {
              closeController();
              return;
            }

            const chunk = decoder.decode(value);
            const lines = chunk.split("\n");

            for (const line of lines) {
              if (line.startsWith("data: ")) {
                const data = line.slice(6);
                if (data === "[DONE]") {
                  closeController();
                  return;
                }

                try {
                  const json = JSON.parse(data);
                  const content = json.choices[0]?.delta?.content || "";
                  if (content) {
                    controller.enqueue(
                      new TextEncoder().encode(
                        `data: ${JSON.stringify({ content })}\n\n`
                      )
                    );
                  }
                } catch (e) {
                  // Skip invalid JSON
                }
              }
            }
          }
        } catch (error) {
          if (!isClosed) {
            isClosed = true;
            try {
              controller.error(error);
            } catch (e) {
              // Controller may already be closed, try to close normally
              try {
                controller.close();
              } catch (e2) {
                // Ignore
              }
            }
          }
        } finally {
          // Ensure reader is released
          try {
            reader.releaseLock();
          } catch (e) {
            // Ignore
          }
          closeController();
        }
      },
    });

    return new Response(stream, {
      headers: {
        "Content-Type": "text/event-stream",
        "Cache-Control": "no-cache",
        Connection: "keep-alive",
      },
    });
  } catch (error) {
    console.error("ChatGPT API error:", error);
    return new Response(
      JSON.stringify({ error: "Failed to process request" }),
      {
        status: 500,
        headers: { "Content-Type": "application/json" },
      }
    );
  }
}
