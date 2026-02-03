"use client";

import { useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { Document } from "@/types/document";
import { getDocuments, createDocument } from "@/lib/storage";
import { Plus, SearchMd } from "@untitledui/icons";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

export default function Home() {
  const router = useRouter();
  const [documents, setDocuments] = useState<Document[]>([]);
  const [activeTab, setActiveTab] = useState<"drafts" | "archive">("drafts");
  const [searchQuery, setSearchQuery] = useState("");
  const initializedRef = useRef(false);

  useEffect(() => {
    // Load documents on first mount
    // Using queueMicrotask to avoid cascading render warning
    if (!initializedRef.current) {
      initializedRef.current = true;
      queueMicrotask(() => {
        const docs = getDocuments();
        setDocuments(docs);
      });
    }
  }, []);

  const filteredDocuments = documents.filter((doc) => {
    const matchesTab =
      activeTab === "drafts" ? !doc.isArchived : doc.isArchived;
    const matchesSearch =
      doc.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      doc.content.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesTab && matchesSearch;
  });

  const handleNewDraft = () => {
    const newDoc = createDocument("Untitled");
    router.push(`/documents/${newDoc.id}`);
  };

  const handleDocumentClick = (id: string) => {
    router.push(`/documents/${id}`);
  };

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  };

  const getSnippet = (content: string) => {
    // Remove HTML tags and get first 150 characters
    const text = content.replace(/<[^>]*>/g, "");
    return text.length > 150 ? text.substring(0, 150) + "..." : text;
  };

  return (
    <div className="min-h-screen bg-background">
      <div className="max-w-6xl mx-auto px-6 py-12">
        {/* Tabs */}
        <Tabs
          value={activeTab}
          onValueChange={(value) => setActiveTab(value as "drafts" | "archive")}
          className="mb-8"
        >
          <TabsList className="bg-transparent border-b border-gray-300 rounded-none p-0 h-auto">
            <TabsTrigger
              value="drafts"
              className="rounded-none border-b-2 border-transparent data-[state=active]:border-foreground data-[state=active]:bg-transparent focus-visible:ring-0 focus-visible:outline-none"
            >
              Drafts
            </TabsTrigger>
            <TabsTrigger
              value="archive"
              className="rounded-none border-b-2 border-transparent data-[state=active]:border-foreground data-[state=active]:bg-transparent focus-visible:ring-0 focus-visible:outline-none"
            >
              Archive
            </TabsTrigger>
          </TabsList>
        </Tabs>

        {/* Search and New Draft */}
        <div className="flex gap-4 mb-8">
          <div className="flex-1 relative">
            <SearchMd className="absolute left-3 top-1/2 transform -translate-y-1/2 w-5 h-5 text-gray-400 pointer-events-none" />
            <Input
              type="text"
              placeholder="Search..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-10"
            />
          </div>
          <Button
            onClick={handleNewDraft}
            className="bg-primary hover:bg-primary/80 text-white"
          >
            <Plus className="w-4 h-4" /> New Draft
          </Button>
        </div>

        {/* Document Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {filteredDocuments.map((doc) => (
            <Card
              key={doc.id}
              onClick={() => handleDocumentClick(doc.id)}
              className="cursor-pointer hover:shadow-md transition-shadow bg-white border-[#e0e0de] border-solid py-0"
            >
              <CardContent className="p-[16px] flex flex-col gap-[8px]">
                <p className="text-[12px] text-[grey] opacity-50 font-medium leading-normal">
                  {formatDate(doc.updatedAt)}
                </p>
                <div className="flex flex-col gap-[6px]">
                  <h2 className="text-[18px] text-[#686862] font-semibold leading-normal whitespace-nowrap">
                    {doc.title}
                  </h2>
                </div>
                <p className="text-[16px] text-[grey] opacity-50 font-medium leading-normal line-clamp-3 overflow-hidden text-ellipsis">
                  {getSnippet(doc.content)}
                </p>
              </CardContent>
            </Card>
          ))}
        </div>

        {filteredDocuments.length === 0 && (
          <div className="text-center py-12 text-muted-foreground">
            {searchQuery ? "No documents found" : `No ${activeTab} yet`}
          </div>
        )}
      </div>
    </div>
  );
}
