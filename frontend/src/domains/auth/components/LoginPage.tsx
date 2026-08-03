import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { useLogin } from '../hooks/use-login';
import type { LoginRequest } from '../types/auth';
import { loginSchema } from '../utils/login-schema';

export function LoginPage() {
  const { submit, isSubmitting, error } = useLogin();
  const {
    register,
    handleSubmit,
    resetField,
    formState: { errors, isSubmitting: isFormSubmitting },
  } = useForm<LoginRequest>({
    resolver: zodResolver(loginSchema),
    defaultValues: { username: 'admin', password: '' },
  });

  async function onSubmit(values: LoginRequest) {
    await submit(values);
    resetField('password');
  }

  const busy = isSubmitting || isFormSubmitting;

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-50 p-6 text-slate-900">
      <section className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-8 shadow-sm sm:p-10">
        <div className="mb-8">
          <p className="text-sm font-medium tracking-wide text-slate-500">
            AEE Gestão
          </p>
          <h1 className="mt-3 text-3xl font-semibold tracking-tight">
            Acesso administrativo
          </h1>
          <p className="mt-3 text-sm leading-6 text-slate-500">
            Entre para acompanhar os atendimentos e registros financeiros.
          </p>
        </div>

        <form
          className="space-y-5"
          onSubmit={handleSubmit(onSubmit)}
          noValidate
        >
          <div>
            <label className="field-label" htmlFor="username">
              Usuário
            </label>
            <input
              id="username"
              autoComplete="username"
              className="field-input"
              {...register('username')}
            />
            {errors.username && (
              <p className="field-error" role="alert">
                {errors.username.message}
              </p>
            )}
          </div>

          <div>
            <label className="field-label" htmlFor="password">
              Senha
            </label>
            <input
              id="password"
              type="password"
              autoComplete="current-password"
              className="field-input"
              {...register('password')}
            />
            {errors.password && (
              <p className="field-error" role="alert">
                {errors.password.message}
              </p>
            )}
          </div>

          {error === 'invalid-credentials' && (
            <p className="status-error" role="alert">
              Não foi possível entrar. Confira seus dados e tente novamente.
            </p>
          )}
          {error === 'unexpected' && (
            <p className="status-error" role="alert">
              Não foi possível concluir o acesso agora. Tente novamente em
              instantes.
            </p>
          )}

          <button className="primary-button" type="submit" disabled={busy}>
            {busy ? 'Entrando…' : 'Entrar'}
          </button>
        </form>
      </section>
    </main>
  );
}
