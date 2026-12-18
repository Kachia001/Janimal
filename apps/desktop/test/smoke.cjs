const { app, BrowserWindow } = require('electron')
const assert = require('node:assert/strict')
const { setTimeout: delay } = require('node:timers/promises')
const { randomUUID } = require('node:crypto')
const { existsSync, readFileSync } = require('node:fs')
const { join } = require('node:path')
const { Api } = require('../api.cjs')

assert.match(process.env.DESKTOP_API_URL, /^http:\/\/127\.0\.0\.1:\d+$/)
app.setPath('userData', join(__dirname, '../node_modules/.smoke'))
const sessionFile = join(app.getPath('userData'), 'admin-session.bin')
const credentialFile = join(app.getPath('userData'), 'admin-credentials.bin')
const windows = () => BrowserWindow.getAllWindows()
const evaluate = (win, code) => win.webContents.executeJavaScript(code)
const content = (win) => evaluate(win, 'document.body.innerText')
async function until(check, label) {
  for (let i = 0; i < 100; i++) {
    const result = await check()
    if (result) return result
    await delay(75)
  }
  throw new Error(label + ' ' + JSON.stringify(await Promise.all(windows().map(content))))
}
const shows = (win, text) => until(async () => (await content(win)).includes(text), text)
const click = (win, text) =>
  evaluate(
    win,
    `Array.from(document.querySelectorAll('button')).find(b=>b.innerText.includes(${JSON.stringify(text)})).click()`,
  )
const fill = (win, selector, value) =>
  evaluate(
    win,
    `{
  const field = document.querySelector(${JSON.stringify(selector)})
  field.value=${JSON.stringify(value)}
  field.dispatchEvent(new Event('input',{bubbles:true}))
}`,
  )

async function login(main, remember, saveCredentials) {
  await shows(main, '로그인')
  await shows(main, process.env.DESKTOP_API_URL)
  assert.equal(existsSync(sessionFile), false)
  assert.equal(existsSync(credentialFile), false)
  assert.equal(await evaluate(main, "document.querySelector('input:checked') === null"), true)
  assert.equal(await evaluate(main, "document.querySelector('[name=remember]').checked"), false)
  if (remember) await evaluate(main, "document.querySelector('[name=remember]').click()")
  else await checkFailedLogin(main)
  if (saveCredentials) {
    await evaluate(main, "document.querySelector('[name=rememberPassword]').click()")
    assert.equal(
      await evaluate(main, "document.querySelector('[name=rememberEmail]').checked"),
      true,
    )
  }
  await fill(main, 'input[type=email]', 'admin@example.org')
  await fill(main, 'input[type=password]', process.env.TEST_PASSWORD)
  await click(main, '로그인')
  await shows(main, '실시간 연결됨')
  assert.equal(existsSync(credentialFile), saveCredentials)
  if (saveCredentials) {
    const bytes = readFileSync(credentialFile)
    assert.ok(!bytes.includes(process.env.TEST_PASSWORD))
    assert.ok(!bytes.includes('admin@example.org'))
    assert.ok((await evaluate(main, 'window.desk.loginHint()')).error)
  }
  assert.equal(existsSync(sessionFile), remember)
  if (remember) {
    const encrypted = readFileSync(sessionFile)
    assert.ok(!encrypted.includes(process.env.TEST_PASSWORD))
    assert.ok(!encrypted.includes(process.env.DESKTOP_API_URL))
    const init = await evaluate(main, 'window.desk.init()')
    assert.ok(!('token' in init.data) && !('accessToken' in init.data.user))
  }
}

async function checkFailedLogin(main) {
  await evaluate(main, "document.querySelector('[name=rememberPassword]').click()")
  await fill(main, 'input[type=email]', 'admin@example.org')
  await fill(main, 'input[type=password]', 'incorrect password ')
  await click(main, '로그인')
  await shows(main, '이메일과 비밀번호를 확인해 주세요')
  await shows(main, '공백')
  assert.equal(
    await evaluate(main, "document.querySelector('#password').value === 'incorrect password '"),
    true,
  )
  await evaluate(
    main,
    "document.querySelector('button[aria-label=\u0022비밀번호 보기\u0022]').click()",
  )
  assert.equal(await evaluate(main, "document.querySelector('#password').type"), 'text')
  await fill(main, 'input[type=email]', 'member@example.org')
  await fill(main, '#password', process.env.TEST_PASSWORD)
  await click(main, '로그인')
  await shows(main, '관리자 계정')
  assert.equal(existsSync(credentialFile), false)
  await evaluate(main, "document.querySelector('[name=rememberEmail]').click()")
  assert.equal(await evaluate(main, "document.querySelector('#password').type"), 'password')
}

async function smoke() {
  const main = await until(() => windows()[0], 'main')
  const phase = process.env.TEST_PHASE
  if (['remember', 'remember-both', 'opt-out'].includes(phase))
    return login(main, phase !== 'opt-out', phase === 'remember-both')
  if (phase === 'email-only') {
    await shows(main, process.env.DESKTOP_API_URL)
    assert.deepEqual((await evaluate(main, 'window.desk.loginHint()')).data, {
      email: 'admin@example.org',
      hasPassword: false,
    })
    assert.equal(
      await evaluate(main, "document.querySelector('[name=email]').value"),
      'admin@example.org',
    )
    assert.equal(await evaluate(main, "document.querySelector('#password').required"), true)
    await evaluate(main, "document.querySelector('[name=rememberEmail]').click()")
    await until(() => !existsSync(credentialFile), 'forget email')
    return
  }
  if (phase === 'revoked') {
    await shows(main, '다시 로그인해 주세요.')
    assert.equal(existsSync(sessionFile), false)
    assert.equal(await evaluate(main, "document.querySelectorAll('nav button').length"), 0)
    assert.deepEqual((await evaluate(main, 'window.desk.loginHint()')).data, {
      email: 'admin@example.org',
      hasPassword: true,
    })
    assert.equal(await evaluate(main, "document.querySelector('#password').value.length"), 0)
    await fill(main, '[name=email]', 'member@example.org')
    await until(
      () => evaluate(main, "document.querySelector('#password').required"),
      'account mismatch',
    )
    await fill(main, '[name=email]', 'admin@example.org')
    await until(
      () => evaluate(main, "!document.querySelector('#password').required"),
      'use password',
    )
    await click(main, '로그인')
    await shows(main, '실시간 연결됨')
    assert.equal(existsSync(sessionFile), false)
    await evaluate(main, "document.querySelector('button[aria-label=로그아웃]').click()")
    await shows(main, process.env.DESKTOP_API_URL)
    await evaluate(main, "document.querySelector('[name=rememberPassword]').click()")
    await until(
      () => evaluate(main, "!document.querySelector('[name=rememberPassword]').disabled"),
      'forget password',
    )
    return
  }
  assert.equal(phase, 'restore')
  await shows(main, '실시간 연결됨')
  assert.equal(await evaluate(main, "document.querySelectorAll('nav button').length"), 2)
  await shows(main, 'handler@example.org')
  await click(main, '치즈')
  const observed = await until(() => windows().find((w) => w !== main), 'assigned chat')
  await shows(observed, 'handler@example.org')
  await shows(observed, '담당자 답변입니다')
  await shows(observed, '읽기 전용')
  assert.ok(!(await content(observed)).includes('상담 종료'))
  assert.equal(await evaluate(observed, "!!document.querySelector('textarea')"), false)
  assert.equal(
    await evaluate(observed, "document.querySelectorAll('[role=log] .justify-end').length"),
    1,
  )
  observed.close()
  await until(() => windows().length === 1, 'close observed chat')
  await click(main, '입양 신청')
  await shows(main, '모모')
  await click(main, '모모')
  const adoption = await until(() => windows().find((w) => w !== main), 'application')
  await shows(adoption, '입양 희망합니다')
  assert.ok((await evaluate(adoption, 'window.desk.loginHint()')).error)
  assert.ok((await evaluate(adoption, "window.desk.rooms(1,'')")).error)
  assert.ok((await evaluate(main, "window.desk.open('chat','invalid')")).error)
  assert.ok(!(await content(main)).includes('입양 희망합니다'))
  await click(adoption, '서류 검토')
  await until(
    () => evaluate(adoption, "!!document.querySelector('[role=dialog] form')"),
    'review dialog',
  )
  await evaluate(adoption, "document.querySelector('[role=dialog] form').requestSubmit()")
  await shows(main, '서류 검토')
  main.minimize()
  const member = new Api(process.env.DESKTOP_API_URL, () => {})
  member.token = process.env.TEST_MEMBER
  await member.call('animals/' + process.env.TEST_ANIMAL + '/chat', {
    message: '안녕하세요',
    clientId: randomUUID(),
  })
  const popup = await until(() => windows().find((w) => w !== main && w !== adoption), 'popup')
  await shows(popup, '안녕하세요')
  await until(() => popup.isVisible() && popup.isAlwaysOnTop(), 'always-on-top')
  const { workArea } = require('electron').screen.getDisplayMatching(main.getBounds())
  const { x, y, width, height } = popup.getBounds()
  assert.equal(x + width, workArea.x + workArea.width - 16)
  assert.equal(y + height, workArea.y + workArea.height - 16)
  assert.equal(popup.isFocused(), false)
  assert.equal(await evaluate(popup, 'document.body.scrollHeight <= innerHeight'), true)
  await click(popup, '안녕하세요')
  const chat = await until(
    () => windows().find((w) => w !== main && w !== adoption && w !== popup),
    'chat',
  )
  await shows(chat, '안녕하세요')
  assert.ok(!(await content(chat)).includes('담당자'))
  await fill(chat, 'textarea', '답변입니다')
  await evaluate(chat, "document.querySelector('form').requestSubmit()")
  await shows(chat, '답변입니다')
  await shows(chat, 'admin@example.org')
  main.restore()
  await click(main, '1:1 문의 응대')
  await shows(main, '답변입니다')
  await click(main, '답변입니다')
  await delay(300)
  assert.equal(windows().length, 3)
  await evaluate(main, "document.querySelector('button[aria-label=로그아웃]').click()")
  await shows(main, '로그인')
  assert.equal(existsSync(sessionFile), false)
  assert.equal(await evaluate(main, "document.querySelector('#password').value.length"), 0)
  assert.equal(windows().length, 1)
}
if (process.env.TEST_BUNDLE === '1') require('../dist/windows/resources/app/main.cjs')
else require('../main.cjs')
smoke()
  .then(() => windows()[0].close())
  .catch((e) => {
    console.error(e)
    app.exit(1)
  })
