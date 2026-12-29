import { join } from 'node:path';
import { app, BrowserWindow, nativeTheme, session, shell } from 'electron';
import { SettingsStore } from './settings';
import { MediaProtocol, registerMediaScheme, MEDIA_SCHEME } from './protocol';
import { IpcRouter } from './ipc';

// NFR-11: isolated profile for tests / portable runs.
if (process.env.VT_USER_DATA) app.setPath('userData', process.env.VT_USER_DATA);

registerMediaScheme();

let mainWindow: BrowserWindow | null = null;

const isDev = !app.isPackaged && !!process.env.ELECTRON_RENDERER_URL;

const CSP = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  `img-src 'self' data: blob: ${MEDIA_SCHEME}:`,
  `media-src 'self' blob: ${MEDIA_SCHEME}:`,
  "font-src 'self' data:",
  "connect-src 'self'",
  "object-src 'none'",
  "base-uri 'none'",
  "frame-ancestors 'none'",
].join('; ');

function createWindow(settings: SettingsStore): BrowserWindow {
  const dark = nativeTheme.shouldUseDarkColors;
  const win = new BrowserWindow({
    width: 1100,
    height: 720,
    minWidth: 900,
    minHeight: 600,
    show: false,
    title: 'VioRefiner',
    frame: process.platform === 'darwin',
    titleBarStyle: process.platform === 'darwin' ? 'hiddenInset' : 'hidden',
    backgroundColor:
      settings.get().theme === 'light' || (settings.get().theme === 'system' && !dark)
        ? '#FAFAFA'
        : '#0A0A0A',
    autoHideMenuBar: true,
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
      webSecurity: true,
      spellcheck: false,
    },
  });
  win.setMenu(null);

  win.once('ready-to-show', () => win.show());

  // NFR-03: block navigation and new windows.
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https:\/\//.test(url)) void shell.openExternal(url);
    return { action: 'deny' };
  });
  win.webContents.on('will-navigate', (e, url) => {
    if (!isDev || !url.startsWith(process.env.ELECTRON_RENDERER_URL!)) e.preventDefault();
  });

  if (isDev) void win.loadURL(process.env.ELECTRON_RENDERER_URL!);
  else void win.loadFile(join(__dirname, '../renderer/index.html'));
  return win;
}

app.whenReady().then(() => {
  const settings = new SettingsStore(join(app.getPath('userData'), 'settings.json'));
  nativeTheme.themeSource = settings.get().theme;

  if (!isDev) {
    session.defaultSession.webRequest.onHeadersReceived((details, cb) => {
      cb({ responseHeaders: { ...details.responseHeaders, 'Content-Security-Policy': [CSP] } });
    });
  }
  session.defaultSession.setPermissionRequestHandler((_wc, _perm, cb) => cb(false));

  const media = new MediaProtocol();
  media.install();

  const router = new IpcRouter(settings, media, () => mainWindow);
  router.register();
  void router.refreshStatus();

  mainWindow = createWindow(settings);
  mainWindow.on('closed', () => (mainWindow = null));

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      mainWindow = createWindow(settings);
      mainWindow.on('closed', () => (mainWindow = null));
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
