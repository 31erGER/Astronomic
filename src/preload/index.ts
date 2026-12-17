import { contextBridge, ipcRenderer } from 'electron'
import type { Api } from '../shared/types'

function listen<T extends unknown[]>(channel: string, listener: (...args: T) => void): () => void {
  const handler = (_: unknown, ...args: unknown[]): void => listener(...(args as T))
  ipcRenderer.on(channel, handler)
  return () => ipcRenderer.off(channel, handler)
}

const api: Api = {
  getState: () => ipcRenderer.invoke('get-state'),
  onState: (listener) => listen('state', listener),
  selectPreset: (preset) => ipcRenderer.invoke('select-preset', preset),
  quickSelect: (preset) => ipcRenderer.invoke('quick-select', preset),
  setBand: (preset, band, value) => ipcRenderer.invoke('set-band', preset, band, value),
  renamePreset: (preset, name) => ipcRenderer.invoke('rename-preset', preset, name),
  save: () => ipcRenderer.invoke('save'),
  revert: () => ipcRenderer.invoke('revert'),
  exportPresets: () => ipcRenderer.invoke('export-presets'),
  importPresets: () => ipcRenderer.invoke('import-presets'),
  setHotkey: (hotkey) => ipcRenderer.invoke('set-hotkey', hotkey),
  setRestorePreset: (enabled) => ipcRenderer.invoke('set-restore-preset', enabled),
  setOpenAtLogin: (enabled) => ipcRenderer.invoke('set-open-at-login', enabled),
  openEditor: () => ipcRenderer.invoke('open-editor'),
  hideLauncher: () => ipcRenderer.invoke('hide-launcher'),
  onLauncherShown: (listener) => listen('launcher-shown', listener)
}

contextBridge.exposeInMainWorld('astronomic', api)
