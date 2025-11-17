import { Document } from "@/types/document";

const STORAGE_KEY = "documents";

export function getDocuments(): Document[] {
  if (typeof window === "undefined") return [];

  const stored = localStorage.getItem(STORAGE_KEY);
  if (!stored) {
    // Initialize with sample documents
    const sampleDocs: Document[] = [
      {
        id: "2",
        title: "What makes a great leader?",
        content:
          "What makes a great design leader1. Uplift others The best design leaders are those who uplift others. 2. Have Strong Opinions Effective design leaders are characterized by their strong opinions. This conviction not only fuels their creative vision but also inspires those around them. By articulating their viewpoints with clarity and confidence, they foster an environment where innovative ideas can flourish. Having strong opinions enables design leaders to make decisive choices that guide their teams towards a common goal. It encourages open discussions, allowing team members to present their own perspectives, ultimately leading to a richer design process. Such leaders know how to balance their assertiveness with receptiveness, ensuring that the best ideas surface while still maintaining a clear direction. Moreover, strong opinions can serve as a catalyst for change within an organization. Design leaders who are unafraid to express their views can challenge the status quo, driving their teams to think critically and creatively. This not only enhances the design output but also contributes to a culture of innovation and progress.",
        createdAt: "2025-11-14T00:00:00Z",
        updatedAt: "2025-11-14T00:00:00Z",
        isArchived: false,
      },
      {
        id: "3",
        title: "5 lessons from summer",
        content:
          "<p>This is a sample content for the 5 lessons from summer document. Blablabla...</p>",
        createdAt: "2025-11-13T00:00:00Z",
        updatedAt: "2025-11-13T00:00:00Z",
        isArchived: false,
      },
    ];
    saveDocuments(sampleDocs);
    return sampleDocs;
  }
  return JSON.parse(stored);
}

export function saveDocuments(documents: Document[]): void {
  if (typeof window === "undefined") return;
  localStorage.setItem(STORAGE_KEY, JSON.stringify(documents));
}

export function getDocument(id: string): Document | null {
  const documents = getDocuments();
  return documents.find((doc) => doc.id === id) || null;
}

export function saveDocument(document: Document): void {
  const documents = getDocuments();
  const index = documents.findIndex((doc) => doc.id === document.id);

  if (index >= 0) {
    documents[index] = { ...document, updatedAt: new Date().toISOString() };
  } else {
    documents.push(document);
  }

  saveDocuments(documents);
}

export function createDocument(title: string = "Untitled"): Document {
  const now = new Date().toISOString();
  const newDoc: Document = {
    id: Date.now().toString(),
    title,
    content: "<p></p>",
    outline: "",
    createdAt: now,
    updatedAt: now,
    isArchived: false,
  };

  const documents = getDocuments();
  documents.unshift(newDoc);
  saveDocuments(documents);

  return newDoc;
}

export function deleteDocument(id: string): void {
  const documents = getDocuments();
  const filtered = documents.filter((doc) => doc.id !== id);
  saveDocuments(filtered);
}

export function archiveDocument(id: string): void {
  const documents = getDocuments();
  const doc = documents.find((d) => d.id === id);
  if (doc) {
    doc.isArchived = true;
    doc.updatedAt = new Date().toISOString();
    saveDocuments(documents);
  }
}

export function unarchiveDocument(id: string): void {
  const documents = getDocuments();
  const doc = documents.find((d) => d.id === id);
  if (doc) {
    doc.isArchived = false;
    doc.updatedAt = new Date().toISOString();
    saveDocuments(documents);
  }
}
