'use client';

import { FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import { focusLeadFormError, getLeadFormError, type LeadFormError } from '@/lib/form-error';
import { hasAnalyticsConsent, readAnalyticsConsent } from '@/lib/analytics-consent';
import { trackMetaLead } from '@/lib/meta';
import MetaMeasurementNotice from '@/components/MetaMeasurementNotice';

type Props = { variant: 'f2-a' | 'f2-b' };
type QuizAnswers = { phone: string; experience: string; monthly: string; priority: string };
type SubmitState = 'idle' | 'sending' | 'success' | 'error';

const emptyAnswers: QuizAnswers = { phone: '', experience: '', monthly: '', priority: '' };
const allowedGeo = new Set(['UA', 'MD', 'RO', 'PL', 'CZ', 'SK', 'HU', 'BG', 'LT', 'LV', 'EE', 'DE', 'AT', 'NL', 'BE', 'FR', 'ES', 'PT', 'IT', 'IE', 'DK', 'SE', 'FI', 'NO', 'IS', 'HR', 'SI', 'GR', 'CY', 'MT', 'LU', 'CH', 'GB']);

const options = {
  phone: [
    ['yes', 'Да, смартфон всегда под рукой'],
    ['upgrade', 'Есть, но хочу улучшить качество'],
    ['no', 'Пока нет подходящего смартфона'],
  ],
  experience: [
    ['none', 'Опыта нет'],
    ['beginner', 'Иногда снимаю для себя'],
    ['creator', 'Уже создаю контент'],
    ['professional', 'Есть профессиональный опыт'],
  ],
  monthly: [
    ['yes', 'Да, такой ритм мне подходит'],
    ['discuss', 'Хочу сначала узнать детали'],
    ['no', 'Нет, не смогу выделять время'],
  ],
  priority: [
    ['income', 'Высокий доход и возможность расти'],
    ['anonymity', 'Анонимность и безопасность'],
    ['support', 'Поддержка команды 24/7'],
    ['flexibility', 'Гибкий график'],
  ],
} as const;

export default function FunnelQuiz({ variant }: Props) {
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState<QuizAnswers>(emptyAnswers);
  const [submitState, setSubmitState] = useState<SubmitState>('idle');
  const [formError, setFormError] = useState<LeadFormError | null>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const isEditorial = variant === 'f2-a';
  const tracking = useMemo(() => {
    if (typeof window === 'undefined') return { country: 'PL' };
    const params = new URLSearchParams(window.location.search);
    const requestedGeo = (params.get('geo') || params.get('country') || 'PL').toUpperCase();
    return {
      country: allowedGeo.has(requestedGeo) ? requestedGeo : 'PL',
      utmSource: params.get('utm_source'), utmMedium: params.get('utm_medium'),
      utmCampaign: params.get('utm_campaign'), utmContent: params.get('utm_content'),
      utmTerm: params.get('utm_term'), fbclid: params.get('fbclid'),
      classicResult: params.get('result') === 'classic',
    };
  }, []);

  useEffect(() => {
    if (step === 0) return;
    window.setTimeout(() => cardRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 210);
  }, [step]);

  const hasFitConcern = answers.phone === 'no' || answers.monthly === 'no';

  const totalSteps = 5;
  const progress = Math.max(4, ((step + 1) / totalSteps) * 100);

  function choose(key: keyof QuizAnswers, value: string) {
    setAnswers((current) => ({ ...current, [key]: value }));
    window.setTimeout(() => setStep((current) => Math.min(current + 1, 4)), 180);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    setFormError(null);
    setSubmitState('sending');
    const form = new FormData(event.currentTarget);
    const age = Number(form.get('age'));
    const privacyConsent = form.get('privacyConsent') === 'on';
    const message = [
      `Смартфон: ${answers.phone}`,
      `Ритм раз в месяц: ${answers.monthly}`,
      `Главный мотиватор: ${answers.priority}`,
    ].join(' | ');
    const payload = {
      name: form.get('name'), age,
      telegram: form.get('telegram'), instagram: '',
      experience: answers.experience || 'none', message,
      website: form.get('website'), language: 'ru',
      adultConfirmed: privacyConsent && Number.isInteger(age) && age >= 18,
      privacyConsent,
      analyticsConsent: hasAnalyticsConsent(),
      metaMeasurementOptOut: readAnalyticsConsent() === 'denied',
      landingVariant: variant, ...tracking,
    };
    try {
      const response = await fetch('/api/leads', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
      const result = await response.json() as { ok?: boolean; leadId?: string; duplicate?: boolean; error?: string };
      const succeeded = response.ok && result.ok;
      if (succeeded && result.leadId && !result.duplicate) trackMetaLead(result.leadId);
      if (!succeeded) {
        const nextError = getLeadFormError(result.error);
        setFormError(nextError);
        requestAnimationFrame(() => focusLeadFormError(formElement, nextError));
      }
      setSubmitState(succeeded ? 'success' : 'error');
    } catch { setFormError(getLeadFormError()); setSubmitState('error'); }
  }

  const optionList = (key: keyof QuizAnswers, values: readonly (readonly [string, string])[]) => (
    <div className="f2-options">
      {values.map(([value, label], index) => (
        <button type="button" key={value} onClick={() => choose(key, value)}>
          <span>{String(index + 1).padStart(2, '0')}</span><b>{label}</b><i>→</i>
        </button>
      ))}
    </div>
  );

  return (
    <main className={`f2-page ${isEditorial ? 'f2-editorial' : 'f2-glass'}`}>
      <div className="f2-blob blob-one" /><div className="f2-blob blob-two" />
      <header className="f2-header">
        <div className="f2-brand"><span>EA</span><b>Europe Agency</b></div>
        <span className="f2-counter">{String(Math.min(step + 1, totalSteps)).padStart(2, '0')} / 05</span>
      </header>

      <div className="f2-progress" aria-label={`Шаг ${step + 1} из ${totalSteps}`}><i style={{ width: `${progress}%` }} /></div>

      <section className="f2-shell">
        <aside className="f2-side">
          <p>ЗАЙМЁТ МЕНЬШЕ МИНУТЫ</p>
          <h1>Ищем моделей<br />для <em>Онлифанс</em></h1>
          <p className="f2-salary"><span>З/П от <b>3000$</b> до <b>10000$</b></span><small>в месяц и больше</small></p>
          <div className="f2-side-proof">
            <span><strong>6 лет</strong> опыта</span>
            <span><strong>200+</strong> моделей</span>
            <span><strong>24/7</strong> поддержка</span>
            <span><strong>100%</strong> анонимность</span>
          </div>
        </aside>

        <div className="f2-card" ref={cardRef}>
          <div className={`f2-stage ${step === 0 ? 'is-active' : ''}`}>
            <p className="f2-label">ШАГ 01 · ТЕХНИКА</p>
            <h2>Есть ли у тебя смартфон с камерой?</h2>
            <p className="f2-hint">Профессиональная техника для старта не нужна.</p>
            {optionList('phone', options.phone)}
          </div>

          <div className={`f2-stage ${step === 1 ? 'is-active' : ''}`}>
            <p className="f2-label">ШАГ 02 · ОПЫТ</p>
            <h2>Ты раньше создавала фото или видео?</h2>
            <p className="f2-hint">Правильного ответа нет. Мы обучаем с нуля.</p>
            {optionList('experience', options.experience)}
          </div>

          <div className={`f2-stage ${step === 2 ? 'is-active' : ''}`}>
            <p className="f2-label">ШАГ 03 · РИТМ</p>
            <h2>Сможешь раз в месяц снимать по контент-плану?</h2>
            <p className="f2-hint">Команда заранее готовит понятные задания и примеры.</p>
            {optionList('monthly', options.monthly)}
          </div>

          <div className={`f2-stage ${step === 3 ? 'is-active' : ''}`}>
            <p className="f2-label">ШАГ 04 · ЦЕЛЬ</p>
            <h2>Что для тебя важнее всего сейчас?</h2>
            <p className="f2-hint">Ответ поможет менеджеру начать разговор с нужной темы.</p>
            {optionList('priority', options.priority)}
          </div>

          <div className={`f2-stage f2-final ${step === 4 ? 'is-active' : ''}`}>
            {submitState === 'success' ? (
              <div className="f2-success" role="status">
                <span>✓</span><p>ЗАЯВКА ПРИНЯТА</p><h2>Последний шаг:<br />напиши в Telegram</h2>
                <a href="https://t.me/Agency_EU" target="_blank" rel="noreferrer">Открыть Telegram <b>↗</b></a>
              </div>
            ) : (
              <>
                <p className="f2-label">ФИНАЛ · ЗАЯВКА</p>
                <h2>{!tracking.classicResult && hasFitConcern
                  ? 'Оставь заявку — менеджер уточнит детали'
                  : 'Похоже, формат может тебе подойти'}</h2>
                {!tracking.classicResult && hasFitConcern && <p className="f2-hint">Расскажем об условиях и вместе разберёмся, подходит ли тебе такой формат.</p>}
                <div className="f2-result"><span>от 3000$ до 10000$ в месяц и больше</span><small>выплаты моделей · самая большая ЗП нашей модели 27 000$+</small></div>
                <form method="post" action="/api/leads" onSubmit={submit} onChange={() => { if (formError) { setFormError(null); setSubmitState('idle'); } }}>
                  <label><span>Имя</span><input name="name" minLength={2} maxLength={80} autoComplete="name" placeholder="Как к тебе обращаться?" aria-invalid={formError?.field === 'name'} required /></label>
                  <label><span>Возраст</span><input name="age" type="number" inputMode="numeric" min="18" max="99" placeholder="Твой возраст" aria-invalid={formError?.field === 'age'} required /></label>
                  <label className="f2-wide"><span>Telegram</span><input name="telegram" minLength={5} maxLength={80} autoCapitalize="none" autoComplete="off" placeholder="Например, @anna" aria-invalid={formError?.field === 'telegram'} required /></label>
                  <label className="f2-honey" aria-hidden="true">Website<input name="website" tabIndex={-1} autoComplete="off" /></label>
                  <label className="legal-consent"><input name="privacyConsent" type="checkbox" required /><span>Мне исполнилось 18 лет, и я соглашаюсь на обработку заявки согласно <a href="/privacy">политике конфиденциальности</a>.</span></label>
                  <MetaMeasurementNotice />
                  <button className="f2-submit" disabled={submitState === 'sending'} type="submit">{submitState === 'sending' ? 'Отправляем…' : 'Получить подробности'} <b>→</b></button>
                  <p className="f2-privacy-note">Нажимая кнопку, ты отправляешь данные Europe Agency для ответа на заявку. <a href="/privacy">Подробнее</a></p>
                  {submitState === 'error' && formError && <p className="f2-error" role="alert">{formError.message}</p>}
                </form>
              </>
            )}
          </div>
        </div>
      </section>

      <button className="f2-back" type="button" onClick={() => setStep((current) => Math.max(0, current - 1))} disabled={step === 0 || submitState === 'success'}>← Назад</button>
      <footer className="f2-footer"><span>Europe Agency · Europe</span><span className="legal-links"><a href="/privacy">Конфиденциальность</a><a href="/terms">Условия</a><a href="/data-deletion">Удаление данных</a></span></footer>
    </main>
  );
}
