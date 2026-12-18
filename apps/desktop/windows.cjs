const { BrowserWindow, screen } = require('electron')
const path = require('node:path')
const { pathToFileURL } = require('node:url')

const file = path.join(__dirname, 'dist', 'ui', 'index.html')
const url = pathToFileURL(file).href

class AppWindow {
  constructor(kind, options, id) {
    this.kind = kind
    this.id = id
    this.win = new BrowserWindow({
      show: false,
      autoHideMenuBar: true,
      backgroundColor: '#ffffff',
      ...options,
      webPreferences: {
        preload: path.join(__dirname, 'preload.cjs'),
        nodeIntegration: false,
        contextIsolation: true,
        sandbox: true,
      },
    })
    this.win.removeMenu()
    const contents = this.win.webContents
    contents.on('will-navigate', (e) => e.preventDefault())
    contents.on('will-redirect', (e) => e.preventDefault())
    contents.setWindowOpenHandler(() => ({ action: 'deny' }))
  }
  owns(event) {
    return (
      !this.win.isDestroyed() &&
      this.win.webContents === event.sender &&
      event.senderFrame === event.sender.mainFrame &&
      event.senderFrame.url === url
    )
  }
  async open() {
    await this.win.loadFile(file)
    if (!this.win.isDestroyed()) this.show()
  }
  show() {
    if (this.win.isMinimized()) this.win.restore()
    this.win.show()
    this.win.focus()
  }
  send(event, data) {
    if (!this.win.isDestroyed()) this.win.webContents.send(event, data)
  }
  close() {
    if (!this.win.isDestroyed()) this.win.destroy()
  }
}

class MainWindow extends AppWindow {
  constructor() {
    super('main', { width: 980, height: 760, minWidth: 760, minHeight: 540 })
  }
}

class ChatWindow extends AppWindow {
  constructor(id, api) {
    super('chat', { width: 510, height: 740, minWidth: 380, minHeight: 480 }, id)
    const changed = () => this.send('conversation')
    const socket = api.subscribe('chat:join', { requestId: id }, changed)
    socket.on('chat:message', changed)
    socket.on('chat:closed', changed)
    socket.on('chat:read', (data) => this.send('conversation', data))
    this.win.once('closed', () => socket.disconnect())
  }
}

class ApplicationWindow extends AppWindow {
  constructor(id) {
    super('application', { width: 630, height: 800, minWidth: 440, minHeight: 510 }, id)
  }
}

class PopupWindow extends AppWindow {
  constructor(room, area) {
    const width = 344
    const height = 116
    super(
      'popup',
      {
        width,
        height,
        x: area.x + area.width - width - 16,
        y: area.y + area.height - height - 16,
        frame: false,
        resizable: false,
        movable: false,
        focusable: false,
        skipTaskbar: true,
        alwaysOnTop: true,
        backgroundColor: '#fff',
      },
      room.id,
    )
    this.preview = { name: room.animalName, contact: room.contact, message: room.lastMessage }
    this.win.once('closed', () => clearTimeout(this.timer))
  }
  show() {
    this.win.showInactive()
    this.win.setAlwaysOnTop(true, 'pop-up-menu')
    this.timer = setTimeout(() => this.close(), 6500)
  }
}

class Windows {
  details = new Map()
  popups = new Map()
  main = new MainWindow()

  sender(event) {
    return [this.main, ...this.details.values(), ...this.popups.values()].find((w) => w.owns(event))
  }

  async detail(kind, id, api) {
    const key = kind + ':' + id
    this.popups.get(id)?.close()
    const existing = this.details.get(key)
    if (existing) return existing.show()
    const detail = kind === 'chat' ? new ChatWindow(id, api) : new ApplicationWindow(id)
    this.details.set(key, detail)
    detail.win.once('closed', () => this.details.delete(key))
    try {
      await detail.open()
    } catch (error) {
      detail.close()
      throw error
    }
  }

  notify(room) {
    const chat = this.details.get('chat:' + room.id)
    if (chat?.win.isFocused() && !chat.win.isMinimized()) return
    const { workArea } = screen.getDisplayMatching(this.main.win.getBounds())
    this.popups.get(room.id)?.close()
    if (this.popups.size >= Math.min(3, Math.max(1, Math.floor((workArea.height - 16) / 128))))
      this.popups.values().next().value.close()
    const popup = new PopupWindow(room, workArea)
    this.popups.set(room.id, popup)
    const arrange = () => {
      let offset = 16
      for (const item of [...this.popups.values()].reverse()) {
        const [width, height] = item.win.getSize()
        item.win.setPosition(
          workArea.x + workArea.width - width - 16,
          workArea.y + workArea.height - height - offset,
        )
        offset += height + 12
      }
    }
    popup.win.once('closed', () => {
      this.popups.delete(room.id)
      arrange()
    })
    arrange()
    void popup.open().catch(() => popup.close())
  }

  clear() {
    for (const child of [...this.popups.values(), ...this.details.values()]) child.close()
  }
}

module.exports = { Windows }
