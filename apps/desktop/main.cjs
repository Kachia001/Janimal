const { app, BrowserWindow, dialog } = require('electron')

async function createWindow() {
  const webUrl = new URL(process.env.DESKTOP_WEB_URL ?? 'http://127.0.0.1:3000')
  const isLocalHttp =
    webUrl.protocol === 'http:' && ['127.0.0.1', 'localhost', '[::1]'].includes(webUrl.hostname)

  if ((webUrl.protocol !== 'https:' && !isLocalHttp) || webUrl.username || webUrl.password) {
    throw new Error('DESKTOP_WEB_URL에는 HTTPS 또는 로컬 HTTP 주소를 설정하세요.')
  }

  const desktopUrl = new URL('/desktop', webUrl.origin)
  const window = new BrowserWindow({
    width: 960,
    height: 720,
    autoHideMenuBar: true,
    show: false,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  })

  function restrictNavigation(event) {
    const target = new URL(event.url)
    if (
      target.origin !== desktopUrl.origin ||
      (target.pathname !== '/desktop' && !target.pathname.startsWith('/desktop/'))
    ) {
      event.preventDefault()
    }
  }

  window.webContents.on('will-navigate', restrictNavigation)
  window.webContents.on('will-redirect', restrictNavigation)
  window.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
  await window.loadURL(desktopUrl.href)
  window.show()
}

function showStartupError(error) {
  dialog.showErrorBox('동물보호센터', `웹 화면을 열 수 없습니다.\n${error.message}`)
  app.quit()
}

app
  .whenReady()
  .then(() => {
    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) {
        createWindow().catch(showStartupError)
      }
    })

    return createWindow()
  })
  .catch(showStartupError)

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})
