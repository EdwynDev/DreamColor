
export enum ImageSize {
  Size1K = '1K',
  Size2K = '2K',
  Size4K = '4K',
}

export enum AppMode {
  Kids = 'KIDS',
  Adult = 'ADULT',
}

export interface GeneratedImage {
  id: string;
  url: string; // Base64 data URL
  prompt: string;
  isLoading?: boolean;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'model';
  text: string;
  isLoading?: boolean;
}

export interface BookConfig {
  theme: string;
  name: string;
  mode: AppMode;
  imageSize: ImageSize;
  pageCount: number;
  lineWidth: number; // 1 to 10
  coverImage?: string | null; // Base64 of generated cover
}

declare global {
  interface AIStudio {
    hasSelectedApiKey: () => Promise<boolean>;
    openSelectKey: () => Promise<void>;
  }
}
