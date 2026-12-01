import { useState, type FormEvent } from 'react'
import { ChevronRight, KeyRound, UserRound } from 'lucide-react'
import { ImageSlot } from '../components/ImageSlot'
import { LangToggle } from '../components/LangToggle'
import { TEST_ACCOUNT, useAuth } from '../state/auth'
import { href } from '../state/router'

/**
 * Màn hình đăng nhập – hiện khi vào trang nghiệp vụ mà chưa đăng nhập; đăng nhập xong luôn về trang chủ.
 * Bố cục theo ảnh mẫu người dùng gửi: ảnh tràn màn hình, nửa trái rõ + lời chào, nửa phải kính mờ chứa form.
 * Luôn ở dạng "ảnh tối" (token ghi đè giống hero trang chủ), không đổi theo sáng/tối.
 */
export default function Login() {
  const { login } = useAuth()
  const [user, setUser] = useState('')
  const [pass, setPass] = useState('')
  const [remember, setRemember] = useState(true)
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (!user.trim() || !pass) return setErr('Nhập tên đăng nhập và mật khẩu.')
    setBusy(true)
    const ok = await login(user, pass, remember)
    setBusy(false)
    if (!ok) return setErr('Sai tên đăng nhập hoặc mật khẩu.')
    // Đăng nhập xong LUÔN về trang chủ. Đổi URL + báo router ngay trong cùng lượt (không chờ hashchange bất đồng bộ)
    // để không hiện thoáng trang nghiệp vụ trước khi về Home.
    window.history.pushState(null, '', href('home'))
    window.dispatchEvent(new HashChangeEvent('hashchange'))
  }
  const fillTest = () => {
    setUser(TEST_ACCOUNT.username)
    setPass(TEST_ACCOUNT.password)
    setErr('')
  }
  const invalid = err ? true : undefined
  const desc = err ? 'lg-err' : undefined

  return (
    <div className="login">
      <ImageSlot className="login-bg" src="/images/login-bg.jpg" label="Ảnh nền đăng nhập" size="1920 × 1080 px" />
      <div className="login-shade" aria-hidden="true" />

      <a className="brand login-brand" href={href('home')} aria-label="StockWise, về trang chủ" translate="no">
        STOCKWISE
      </a>

      <LangToggle className="login-lang" />

      <section className="login-hello" lang="en">
        <p className="lh-kicker">Supply chain · Inventory</p>
        <h2>
          <span>Welcome back</span>
          <span>to your</span>
          <em>supply chain.</em>
        </h2>
        <p className="lh-sub">Sign in to track stock, record slips and act on alerts – all in one place.</p>
      </section>

      <main id="main" tabIndex={-1} className="login-pane">
        <form className="login-form" onSubmit={submit} noValidate>
          <h1 className="login-title" lang="en">
            Sign In
          </h1>

          <div className="lg-field">
            <input id="lg-user" name="username" placeholder=" " autoComplete="username" spellCheck={false} autoFocus value={user} onChange={(e) => setUser(e.target.value)} aria-invalid={invalid} aria-describedby={desc} />
            <label htmlFor="lg-user">Tên đăng nhập</label>
            <UserRound size={17} aria-hidden="true" />
          </div>
          <div className="lg-field">
            <input id="lg-pass" name="password" type="password" placeholder=" " autoComplete="current-password" value={pass} onChange={(e) => setPass(e.target.value)} aria-invalid={invalid} aria-describedby={desc} />
            <label htmlFor="lg-pass">Mật khẩu</label>
            <KeyRound size={17} aria-hidden="true" />
          </div>

          <label className="lg-check">
            <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} />
            <span>
              <b>Ghi nhớ</b> đăng nhập trên máy này
            </span>
          </label>

          {err ? (
            <p id="lg-err" role="alert" className="login-err">
              {err}
            </p>
          ) : null}

          <div className="lg-actions">
            <button className="lg-btn" type="submit" disabled={busy}>
              {busy ? 'Đang kiểm tra…' : 'Đăng nhập'} <ChevronRight size={16} aria-hidden="true" />
            </button>
            <a className="lg-link" href={href('home')}>
              Về trang chủ
            </a>
          </div>

          <section className="login-demo" aria-labelledby="lg-demo-h">
            <h2 id="lg-demo-h">Tài khoản dùng thử</h2>
            <dl>
              <div>
                <dt>Tên đăng nhập</dt>
                <dd>
                  <code>{TEST_ACCOUNT.username}</code>
                </dd>
              </div>
              <div>
                <dt>Mật khẩu</dt>
                <dd>
                  <code>{TEST_ACCOUNT.password}</code>
                </dd>
              </div>
            </dl>
            <button type="button" className="lg-fill" onClick={fillTest}>
              Điền sẵn vào form
            </button>
          </section>
        </form>
      </main>
    </div>
  )
}
