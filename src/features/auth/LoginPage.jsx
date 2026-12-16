import { Eye, EyeOff, LogIn } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useSession } from '../../app/session';
import { ErrorText, Field } from '../../components/ui';
import { useMutation } from '../../hooks/useMutation';
import { login } from '../../services/auth';

export function LoginPage() {
  const session = useSession();
  const location = useLocation();
  const navigate = useNavigate();
  const [show, setShow] = useState(false);
  const mutation = useMutation();
  const { register, handleSubmit, formState: { errors } } = useForm();
  const from = location.state?.from;
  const destination = typeof from === 'string' && /^\/(?![\\/])/.test(from) ? from : '/gioi-thieu';

  if (session) return <Navigate to={destination} replace />;
  return <main className="login-page">
    <section className="login-card">
      <div className="login-brand">
        <img src="/media/logo_ichi.png" alt="ICHI Skill" />
        <span>ICHI Skill Admin</span>
      </div>
      <h1>Đăng nhập quản trị</h1>
      <form onSubmit={handleSubmit((values) => mutation.run(
        () => login(values), () => navigate(destination, { replace: true }), '',
      ))}>
        <Field label="Tài khoản" error={errors.username?.message}>
          <input autoFocus autoComplete="username" {...register('username', {
            validate: (value) => !!value.trim() || 'Vui lòng nhập tài khoản.',
          })} />
        </Field>
        <div className="password">
          <Field label="Mật khẩu" error={errors.password?.message}>
            <input type={show ? 'text' : 'password'} autoComplete="current-password"
              {...register('password', { required: 'Vui lòng nhập mật khẩu.' })} />
          </Field>
          <button type="button" className="icon-button" aria-label={show ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
            onClick={() => setShow(!show)}>{show ? <EyeOff size={17} /> : <Eye size={17} />}</button>
        </div>
        <ErrorText>{mutation.error}</ErrorText>
        <button type="submit" className="primary login-submit" disabled={mutation.busy}>
          <LogIn size={18} /> {mutation.busy ? 'Đang đăng nhập…' : 'Đăng nhập'}
        </button>
      </form>
    </section>
  </main>;
}
