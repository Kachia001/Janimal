const { contextBridge, ipcRenderer } = require('electron')

const invoke =
  (action) =>
  (...args) =>
    ipcRenderer.invoke('desk', action, ...args)
const listen = (channel) => (callback) => {
  const listener = (_, data) => callback(data)
  ipcRenderer.on(channel, listener)
  return () => ipcRenderer.off(channel, listener)
}

contextBridge.exposeInMainWorld('desk', {
  init: invoke('init'),
  login: invoke('login'),
  loginHint: invoke('loginHint'),
  forgetLogin: invoke('forgetLogin'),
  restore: invoke('restore'),
  logout: invoke('logout'),
  open: invoke('open'),
  rooms: invoke('rooms'),
  room: invoke('room'),
  messages: invoke('messages'),
  send: invoke('send'),
  read: invoke('read'),
  closeChat: invoke('closeChat'),
  applications: invoke('applications'),
  application: invoke('application'),
  schedule: invoke('schedule'),
  decide: invoke('decide'),
  history: invoke('history'),
  memo: invoke('memo'),
  search: invoke('search'),
  dismiss: invoke('dismiss'),
  view: invoke('view'),
  onInbox: listen('inbox'),
  onRefresh: listen('refresh'),
  onConversation: listen('conversation'),
  onExpired: listen('expired'),
  onApplicationsChanged: listen('applicationsChanged'),
  onSearch: listen('search'),
})
