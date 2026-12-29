import { contextBridge, ipcRenderer, webUtils, type IpcRendererEvent } from 'electron';
import { IPC, type ConversionProgress } from '@shared/types';
import type { VtApi } from './api';

const invoke = ipcRenderer.invoke.bind(ipcRenderer);

const api: VtApi = {
  ffmpeg: {
    status: () => invoke(IPC.ffmpegStatus),
    recheck: () => invoke(IPC.ffmpegRecheck),
    pickPath: () => invoke(IPC.ffmpegPick),
    setPath: (path) => invoke(IPC.ffmpegSetPath, path),
  },
  file: {
    pick: () => invoke(IPC.filePick),
    pathForFile: (file) => webUtils.getPathForFile(file),
    load: (path) => invoke(IPC.fileLoad, path),
  },
  convert: {
    resolveOutput: (job) => invoke(IPC.resolveOutput, job),
    start: (job) => invoke(IPC.convertStart, job),
    cancel: () => invoke(IPC.convertCancel),
    onProgress: (cb) => {
      const listener = (_e: IpcRendererEvent, p: ConversionProgress) => cb(p);
      ipcRenderer.on(IPC.convertProgress, listener);
      return () => ipcRenderer.removeListener(IPC.convertProgress, listener);
    },
  },
  settings: {
    get: () => invoke(IPC.settingsGet),
    set: (patch) => invoke(IPC.settingsSet, patch),
  },
  dialog: {
    pickOutputDir: () => invoke(IPC.pickDir),
  },
  shell: {
    showInFolder: (path) => invoke(IPC.showInFolder, path),
    open: (path) => invoke(IPC.openPath, path),
  },
  win: {
    minimize: () => invoke(IPC.winMinimize),
    toggleMaximize: () => invoke(IPC.winToggleMaximize),
    close: () => invoke(IPC.winClose),
  },
  app: {
    info: () => invoke(IPC.appInfo),
  },
  clipboard: {
    write: (text) => invoke(IPC.clipboardWrite, text),
  },
};

contextBridge.exposeInMainWorld('vt', api);
