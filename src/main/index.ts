import { app, BrowserWindow, dialog, ipcMain } from 'electron';
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));

function createWindow(): void {
  const mainWindow = new BrowserWindow({
    width: 1440,
    height: 1000,
    minWidth: 980,
    minHeight: 720,
    title: 'Thumbnail generator',
    icon: join(__dirname, '../../assets/icons/icon-256.png'),
    webPreferences: {
      preload: join(__dirname, '../preload/index.mjs'),
      contextIsolation: true,
      nodeIntegration: false
    }
  });

  if (process.env.ELECTRON_RENDERER_URL) {
    mainWindow.loadURL(process.env.ELECTRON_RENDERER_URL);
  } else {
    mainWindow.loadFile(join(__dirname, '../renderer/index.html'));
  }
}

ipcMain.handle(
  'thumbnail:save-png',
  async (event, payload: { defaultFileName: string; dataUrl: string }) => {
    const pngMatch = payload.dataUrl.match(/^data:image\/png;base64,(?<base64>.+)$/);

    if (!pngMatch?.groups?.base64) {
      throw new Error('The thumbnail preview did not produce a valid PNG.');
    }

    const parentWindow = BrowserWindow.fromWebContents(event.sender) ?? undefined;
    const saveDialogOptions = {
      title: 'Save thumbnail',
      defaultPath: payload.defaultFileName,
      filters: [{ name: 'PNG image', extensions: ['png'] }]
    };
    const result = parentWindow
      ? await dialog.showSaveDialog(parentWindow, saveDialogOptions)
      : await dialog.showSaveDialog(saveDialogOptions);

    if (result.canceled || !result.filePath) {
      return { canceled: true };
    }

    await mkdir(dirname(result.filePath), { recursive: true });
    await writeFile(result.filePath, Buffer.from(pngMatch.groups.base64, 'base64'));
    return { canceled: false, filePath: result.filePath };
  }
);

app.whenReady().then(() => {
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
