import type { ThumbnailApi } from '../../preload';

declare global {
  interface Window {
    thumbnailApi: ThumbnailApi;
  }
}

export {};
