// Staff events are invalidations, not message payloads. Always query the
// authorized inbox independently of the page or filter shown in the main window.
class Inbox {
  cursor = null
  stopped = false
  live = false
  constructor(api, update, notify) {
    this.api = api
    this.update = update
    this.notify = notify
  }

  start() {
    this.socket = this.api.subscribe('chat:watch-staff', {}, () => {
      this.live = true
      this.refresh()
    })
    this.socket.on('chat:rooms-changed', () => this.refresh())
    this.socket.on('disconnect', () => {
      this.live = false
      this.update({ live: false })
    })
    this.timer = setInterval(() => {
      if (!this.live || Date.now() - this.lastSync >= 30000 || !this.lastSync) this.refresh()
    }, 6000)
    return this.refresh()
  }

  async refresh() {
    if (this.stopped) return
    if (this.busy) {
      this.again = true
      return
    }
    this.busy = true
    try {
      const first = await this.api.rooms()
      const next = first.items[0]?.lastId ?? 0
      const incoming = []
      if (this.cursor !== null) {
        let page = first
        while (!this.stopped) {
          incoming.push(
            ...page.items.filter(
              (r) =>
                r.lastId > this.cursor &&
                r.canManage !== false &&
                r.unread &&
                r.lastFromApplicant &&
                ['PENDING', 'ANSWERED'].includes(r.status),
            ),
          )
          if (
            !page.items.length ||
            page.items.at(-1).lastId <= this.cursor ||
            page.page >= page.totalPages
          )
            break
          page = await this.api.rooms(page.page + 1)
        }
      }
      if (this.stopped) return
      this.cursor = Math.max(this.cursor ?? 0, next)
      this.lastSync = Date.now()
      this.update({ live: this.live, first })
      for (const room of new Map(incoming.reverse().map((r) => [r.id, r])).values())
        this.notify(room)
    } catch {
      this.lastSync = 0
      if (!this.stopped) this.update({ live: false, failed: true })
    } finally {
      this.busy = false
      if (this.again) {
        this.again = false
        void this.refresh()
      }
    }
  }

  stop() {
    this.stopped = true
    clearInterval(this.timer)
    this.socket?.removeAllListeners().disconnect()
  }
}
module.exports = { Inbox }
