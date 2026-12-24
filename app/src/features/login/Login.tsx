import { Link, Navigate, useSearchParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Button } from '~/components/ui/button';
import { Input } from '~/components/ui/input';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '~/components/ui/card';
import { Label } from '~/components/ui/label';
import { useAuthStore } from '~/stores/authStore';
import { Eye, EyeOff, LogIn } from 'lucide-react';
import { useState } from 'react';
import { loginFormSchema, type LoginFormData } from './login-models';
import { useMutation } from '@tanstack/react-query';
import { Helmet } from 'react-helmet';
import { readReturnTo, withReturnTo } from '~/lib/return-to';

export function Login() {
  const [showPassword, setShowPassword] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [searchParams] = useSearchParams();
  const { isAuthenticated } = useAuthStore();
  const returnTo = readReturnTo(searchParams);

  const loginMutation = useMutation({
    mutationFn: ({ email, password }: LoginFormData) =>
      useAuthStore.getState().login(email, password),
    onSuccess: (result) => {
      setFormError(result.isErr() ? result.error.message : null);
    },
  });

  const form = useForm<LoginFormData>({
    resolver: zodResolver(loginFormSchema),
    defaultValues: {
      email: '',
      password: '',
    },
  });

  const onSubmit = (data: LoginFormData) => {
    setFormError(null);
    loginMutation.mutate({
      email: data.email,
      password: data.password,
    });
  };

  if (isAuthenticated)
    return <Navigate to={returnTo} replace />;

  return (
    <div className="min-h-screen bg-gradient-hero flex items-center justify-center p-4">
      <Helmet>
        <title>Login</title>
      </Helmet>
      <Card className="w-full max-w-md shadow-card border-0">
        <CardHeader className="text-center space-y-2">
          <div className="w-16 h-16 bg-gradient-primary rounded-full flex items-center justify-center mx-auto mb-4">
            <span className="text-2xl font-bold text-white">ES</span>
          </div>
          <CardTitle className="text-2xl font-bold">Welcome Back</CardTitle>
          <CardDescription>Sign in to your account</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <div className="space-y-3">
              <div className="space-y-2">
                <Label htmlFor="email">Email</Label>
                <Input
                  id="email"
                  type="email"
                  placeholder="Email address"
                  {...form.register('email')}
                  className="h-12 rounded-xl border-border focus:border-primary"
                  disabled={loginMutation.isPending}
                />
                <div className="text-destructive text-sm">{form.formState.errors.email?.message}</div>
              </div>
              
              <div className="space-y-2">
                <Label htmlFor="password">Password</Label>
                <div className="relative">
                  <Input
                    id="password"
                    type={showPassword ? 'text' : 'password'}
                    placeholder="Password"
                    {...form.register('password')}
                    className="h-12 rounded-xl border-border focus:border-primary pr-12"
                    disabled={loginMutation.isPending}
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="absolute right-1 top-1 h-10 w-10"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    onClick={() => setShowPassword(!showPassword)}
                    disabled={loginMutation.isPending}
                  >
                    {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                  </Button>
                </div>
                <div className="text-destructive text-sm">{form.formState.errors.password?.message || formError}</div>
              </div>
            </div>

            <Button
              type="submit"
              className="w-full"
              disabled={loginMutation.isPending}
            >
              {loginMutation.isPending ? (
                <>
                  <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  <span className="sr-only">Signing in...</span>
                </>
              ) : (
                <>
                  <LogIn className="mr-2" size={18} />
                  Sign In
                </>
              )}
            </Button>
          </form>

          <div className="mt-6 text-center">
            <Link
              to={withReturnTo('/register', returnTo)}
              className="text-sm text-muted-foreground hover:text-primary transition-colors"
            >
              Don't have an account? Sign up
            </Link>
          </div>
        </CardContent>
      </Card>
    </div>
  );
} 