'use client';

import { useEffect, useState, useRef } from 'react';
import { useRouter, useParams } from 'next/navigation';
import { Document } from '@/types/document';
import { getDocument, saveDocument } from '@/lib/storage';
import Editor from '@/components/Editor';
import { ArrowLeft, X } from '@untitledui/icons';
import { Button } from '@/components/ui/button';

export default function DocumentPage() {
  const router = useRouter();
  const params = useParams();
  const id = params.id as string;
  
  const [document, setDocument] = useState<Document | null>(null);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [outline, setOutline] = useState('');
  const initializedRef = useRef<string>('');

  useEffect(() => {
    // Load document on mount or when id changes
    // Using queueMicrotask to avoid cascading render warning
    if (initializedRef.current !== id) {
      initializedRef.current = id;
      queueMicrotask(() => {
        const doc = getDocument(id);
        if (!doc) {
          router.push('/');
          return;
        }
        setDocument(doc);
        setTitle(doc.title);
        setContent(doc.content);
        setOutline(doc.outline || '');
      });
    }
  }, [id, router]);

  useEffect(() => {
    if (!document) return;

    const saveTimeout = setTimeout(() => {
      const updatedDoc: Document = {
        ...document,
        title,
        content,
        outline,
        updatedAt: new Date().toISOString(),
      };
      saveDocument(updatedDoc);
      setDocument(updatedDoc);
    }, 1000);

    return () => clearTimeout(saveTimeout);
  }, [title, content, outline, document]);

  if (!document) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-gray-500">Loading...</div>
      </div>
    );
  }

  return (
    <div className="h-screen flex bg-[#f7f5f4]">
      {/* Sidebar */}
      <div className="bg-[#f7f5f4] border border-[#d6d7d4] border-solid h-full w-[60px] flex items-start p-[18px]">
        <Button
          variant="ghost"
          size="icon"
          onClick={() => router.push('/')}
          className="text-[#2e2d26] hover:bg-transparent"
        >
          <ArrowLeft className="w-6 h-6" />
        </Button>
      </div>

      {/* Main Editor Area */}
      <div className="flex-1 flex flex-col h-full">
        {/* Title Header */}
        <div className="bg-[#f7f5f4] border border-[#d6d7d4] border-solid flex items-center justify-between p-[18px]">
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="bg-transparent border-none outline-none text-[18px] text-[#2e2d26] font-normal flex-1"
            placeholder="Untitled"
          />
          <Button
            variant="ghost"
            size="icon"
            onClick={() => router.push('/')}
            className="text-[#2e2d26] hover:bg-transparent"
          >
            <X className="w-[18px] h-[18px]" />
          </Button>
        </div>

        {/* Editor */}
        <div className="flex-1 overflow-hidden">
          <Editor 
            content={content} 
            onChange={setContent} 
            outline={outline}
            onOutlineChange={setOutline}
            title={title} 
          />
        </div>
      </div>
    </div>
  );
}

