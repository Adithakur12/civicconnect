import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import api from '@/api/client';
import { useAuth } from '@/context/AuthContext';
import { useLanguage } from '@/context/LanguageContext';
import { Button } from '@/components/ui/button';
import { Input, Label } from '@/components/ui/input';

export default function Login() {
  const { login } = useAuth();
  const { t } = useLanguage();
  const navigate = useNavigate();
  const [step, setStep] = useState(1);
  const [phone, setPhone] = useState('');
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [role, setRole] = useState('citizen');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [hint, setHint] = useState('');

  async function requestOtp(e) {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const { data } = await api.post('/auth/otp/request', { phone });
      setHint(data.demoHint || 'OTP sent');
      setStep(2);
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to send OTP');
    } finally {
      setLoading(false);
    }
  }

  async function verify(e) {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const { data } = await api.post('/auth/otp/verify', { phone, code, name, role });
      login(data.token, data.user);
      navigate(data.user.role === 'officer' || data.user.role === 'admin' ? '/officer' : '/report');
    } catch (err) {
      setError(err.response?.data?.error || 'Invalid OTP');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="relative min-h-screen overflow-hidden">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,#0E749055,transparent_50%),radial-gradient(ellipse_at_bottom_left,#2DD4BF33,transparent_45%),linear-gradient(180deg,#EEF4F7,#dceaf0)] dark:bg-[radial-gradient(ellipse_at_top,#0E749044,transparent_50%),#070e14]" />
      <div className="relative mx-auto flex min-h-screen max-w-md flex-col justify-center px-4 py-12">
        <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}>
          <Link to="/" className="font-display text-3xl text-forest dark:text-leaf">
            {t('brand')}
          </Link>
          <p className="mt-2 text-sm text-ink/60 dark:text-white/60">OTP login — no password needed</p>
        </motion.div>

        <motion.form
          key={step}
          initial={{ opacity: 0, x: 12 }}
          animate={{ opacity: 1, x: 0 }}
          onSubmit={step === 1 ? requestOtp : verify}
          className="mt-8 space-y-4 rounded-3xl border border-forest/10 bg-white/85 p-6 shadow-xl shadow-forest/10 backdrop-blur dark:bg-white/5 dark:border-white/10"
        >
          {step === 1 ? (
            <>
              <div className="space-y-1.5">
                <Label>Phone</Label>
                <Input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="10-digit mobile" inputMode="tel" required />
              </div>
              <div className="flex gap-2">
                {['citizen', 'officer'].map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setRole(r)}
                    className={`flex-1 rounded-xl border py-2.5 text-sm font-semibold capitalize transition hover:-translate-y-0.5 ${
                      role === r
                        ? 'border-forest bg-forest text-white shadow-md shadow-forest/25'
                        : 'border-forest/15 text-forest hover:border-moss dark:text-sand dark:border-white/20'
                    }`}
                  >
                    {r}
                  </button>
                ))}
              </div>
            </>
          ) : (
            <>
              <div className="space-y-1.5">
                <Label>Your name</Label>
                <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Optional" />
              </div>
              <div className="space-y-1.5">
                <Label>OTP</Label>
                <Input value={code} onChange={(e) => setCode(e.target.value)} placeholder="6-digit code" inputMode="numeric" required />
              </div>
              {hint && <p className="text-xs text-moss dark:text-leaf">{hint}. Demo OTP often 123456 if configured.</p>}
            </>
          )}
          {error && <p className="text-sm text-coral">{error}</p>}
          <Button type="submit" className="w-full" disabled={loading}>
            {loading ? 'Please wait…' : step === 1 ? 'Get OTP' : 'Verify & continue'}
          </Button>
          {step === 2 && (
            <button type="button" className="w-full text-xs text-ink/50 hover:text-moss" onClick={() => setStep(1)}>
              Change phone
            </button>
          )}
        </motion.form>
      </div>
    </div>
  );
}
