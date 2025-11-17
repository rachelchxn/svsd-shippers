export interface Document {
  id: string;
  title: string;
  content: string;
  outline?: string;
  createdAt: string;
  updatedAt: string;
  isArchived: boolean;
}

