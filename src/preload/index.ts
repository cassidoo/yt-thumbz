import { contextBridge, ipcRenderer } from 'electron';

export type SavePngResult =
  | { canceled: true }
  | { canceled: false; filePath: string };

export type ThumbnailApi = {
  savePng: (defaultFileName: string, dataUrl: string) => Promise<SavePngResult>;
};

const api: ThumbnailApi = {
  savePng: (defaultFileName, dataUrl) =>
    ipcRenderer.invoke('thumbnail:save-png', { defaultFileName, dataUrl })
};

contextBridge.exposeInMainWorld('thumbnailApi', api);
