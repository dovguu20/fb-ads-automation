'use client';

import { FormEvent, useMemo, useState } from 'react';
import { focusLeadFormError, getLeadFormError, type LeadFormError } from '@/lib/form-error';
import { hasAnalyticsConsent, readAnalyticsConsent } from '@/lib/analytics-consent';
import { trackMetaLead } from '@/lib/meta';
import MetaMeasurementNotice from '@/components/MetaMeasurementNotice';

type Props = { variant: 'f3-a' | 'f3-b' };
type SubmitState = 'idle' | 'sending' | 'success' | 'error';
type Topic = 'work' | 'income' | 'anonymity' | 'experience' | 'support';

const allowedGeo = new Set(['UA', 'MD', 'RO', 'PL', 'CZ', 'SK', 'HU', 'BG', 'LT', 'LV', 'EE', 'DE', 'AT', 'NL', 'BE', 'FR', 'ES', 'PT', 'IT', 'IE', 'DK', 'SE', 'FI', 'NO', 'IS', 'HR', 'SI', 'GR', 'CY', 'MT', 'LU', 'CH', 'GB']);

const topicCopy: Record<Topic, { question: string; answer: React.ReactNode }> = {
  work: {
    question: 'Что именно нужно делать?',
    answer: <>Ты создаёшь фото и видео по готовому контент-плану <strong>один раз в месяц</strong>. Достаточно обычного смартфона. Работаешь когда удобно, из любой точки мира.</>,
  },
  income: {
    question: 'Какая оплата?',
    answer: <>Оплата процентная. Выплаты моделей: <strong>от 3000$ до 10000$ в месяц и больше</strong>. Самая большая ЗП нашей модели: <strong>27 000$+ за месяц</strong>. После двух недель доступен аванс.</>,
  },
  anonymity: {
    question: 'А это анонимно?',
    answer: <>Да, <strong>полная анонимность</strong>. Твоя безопасность — наш приоритет. Менеджер подробно объяснит, как это устроено, ещё до начала работы.</>,
  },
  experience: {
    question: 'А если у меня нет опыта?',
    answer: <>Опыт не нужен. Мы обучаем с нуля, даём понятные примеры и сопровождаем после старта.</>,
  },
  support: {
    question: 'Что даёт агентство?',
    answer: <><strong>Поддержка 24/7</strong>: личный менеджер всегда на связи. Профессиональное продвижение, чтобы ты росла и зарабатывала больше. А ещё психолог, диетолог, английский, фитнес-тренер и апартаменты для съёмок.</>,
  },
};

export default function FunnelPreview({ variant }: Props) {
  const [step, setStep] = useState(0);
  const [answeredTopics, setAnsweredTopics] = useState<Topic[]>([]);
  const [submitState, setSubmitState] = useState<SubmitState>('idle');
  const [formError, setFormError] = useState<LeadFormError | null>(null);
  const isEditorial = variant === 'f3-a';
  const tracking = useMemo(() => {
    if (typeof window === 'undefined') return { country: 'PL' };
    const params = new URLSearchParams(window.location.search);
    const requestedGeo = (params.get('geo') || params.get('country') || 'PL').toUpperCase();
    return {
      country: allowedGeo.has(requestedGeo) ? requestedGeo : 'PL',
      utmSource: params.get('utm_source'), utmMedium: params.get('utm_medium'),
      utmCampaign: params.get('utm_campaign'), utmContent: params.get('utm_content'),
      utmTerm: params.get('utm_term'), fbclid: params.get('fbclid'),
    };
  }, []);

  function chooseTopic(value: Topic) {
    setAnsweredTopics((current) => current.includes(value) ? current : [...current, value]);
    setStep(1);
  }

  const nextTopic = answeredTopics.length === 0
    ? null
    : ([answeredTopics[0] === 'work' ? 'income' : 'work', 'anonymity', 'experience', 'support'] as Topic[])
      .find((topic) => !answeredTopics.includes(topic));
  const secondRoundTopics: Topic[] = answeredTopics.length === 1
    ? [answeredTopics[0] === 'work' ? 'income' : 'work', 'anonymity']
    : [];

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    setFormError(null);
    setSubmitState('sending');
    const form = new FormData(event.currentTarget);
    const age = Number(form.get('age'));
    const privacyConsent = form.get('privacyConsent') === 'on';
    const payload = {
      name: form.get('name'), age,
      telegram: form.get('telegram'), instagram: '',
      experience: form.get('experience'),
      message: `Диалог: открыты темы ${answeredTopics.join(', ')}`,
      website: form.get('website'), language: 'ru',
      adultConfirmed: privacyConsent && Number.isInteger(age) && age >= 18,
      privacyConsent, analyticsConsent: hasAnalyticsConsent(),
      metaMeasurementOptOut: readAnalyticsConsent() === 'denied',
      landingVariant: variant, ...tracking,
    };
    try {
      const response = await fetch('/api/leads', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload),
      });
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

  return (
    <main className={`f3-page ${isEditorial ? 'f3-editorial' : 'f3-glass'}`}>
      <div className="f3-orb f3-orb-one" /><div className="f3-orb f3-orb-two" />
      <section className="f3-phone">
        <header className="f3-topbar">
          <span className="f3-back" aria-hidden="true">EA</span>
          <div className="f3-person">
            <span className="f3-avatar">EA<i /></span>
            <div><b>Europe Agency</b><small>автоматический гид</small></div>
          </div>
          <span className="f3-more">•••</span>
        </header>

        {submitState === 'success' ? (
          <div className="f3-success" role="status">
            <span>✓</span><small>ЗАЯВКА ПРИНЯТА</small>
            <h1>Теперь напиши<br />нам в Telegram</h1>
            <p>Менеджер лично расскажет детали и ответит на вопросы.</p>
            <a href="https://t.me/Agency_EU" target="_blank" rel="noreferrer">Открыть Telegram <b>↗</b></a>
          </div>
        ) : step < 3 ? (
          <div className="f3-chat" aria-live="polite">
            <div className="f3-date">СЕГОДНЯ</div>
            <div className="f3-message f3-in">
              Привет! Мы ищем моделей для <strong>Онлифанс</strong>. З/П <strong>от 3000$ до 10000$ в месяц</strong> и больше. Коротко покажу, как всё устроено в Europe Agency.
              <time>сейчас</time>
            </div>

            {step === 0 && (
              <div className="f3-actions f3-enter">
                <p>Что рассказать сначала?</p>
                <button type="button" onClick={() => chooseTopic('work')}><span>01</span>Что нужно делать?<b>→</b></button>
                <button type="button" onClick={() => chooseTopic('income')}><span>02</span>Какая оплата?<b>→</b></button>
              </div>
            )}

            {answeredTopics.map((topic) => (
              <div className="f3-answer-pair f3-enter" key={topic}>
                <div className="f3-message f3-out">{topicCopy[topic].question}<time>сейчас</time></div>
                <div className="f3-message f3-in">{topicCopy[topic].answer}<time>сейчас</time></div>
              </div>
            ))}

            {answeredTopics.length === 1 && (
              <div className="f3-actions f3-enter">
                <p>Что рассказать дальше?</p>
                {secondRoundTopics.map((topic, index) => (
                  <button type="button" key={topic} onClick={() => chooseTopic(topic)}>
                    <span>0{index + 1}</span>{topicCopy[topic].question}<b>→</b>
                  </button>
                ))}
              </div>
            )}

            {answeredTopics.length >= 2 && (
              <div className="f3-decision f3-enter">
                <button className="f3-primary" type="button" onClick={() => setStep(3)}>Мне подходит <b>→</b></button>
                {nextTopic && (
                  <button className="f3-secondary" type="button" onClick={() => chooseTopic(nextTopic)}>
                    <small>ЕЩЁ ВОПРОС</small><span>{topicCopy[nextTopic].question}</span><b>＋</b>
                  </button>
                )}
              </div>
            )}
          </div>
        ) : (
          <div className="f3-form-wrap f3-enter">
            <button className="f3-form-back" type="button" onClick={() => setStep(1)}>← Вернуться в диалог</button>
            <small>ПОСЛЕДНИЙ ШАГ</small>
            <h1>Стань частью<br />успешной команды</h1>
            <p>Четыре поля. Менеджер свяжется с тобой в Telegram.</p>
            <form method="post" action="/api/leads" onSubmit={submit} onChange={() => { if (formError) { setFormError(null); setSubmitState('idle'); } }}>
              <label><span>Имя</span><input name="name" minLength={2} maxLength={80} autoComplete="name" placeholder="Как к тебе обращаться?" aria-invalid={formError?.field === 'name'} required /></label>
              <label><span>Возраст</span><input name="age" type="number" min="18" max="99" inputMode="numeric" placeholder="Твой возраст" aria-invalid={formError?.field === 'age'} required /></label>
              <label><span>Опыт</span><select name="experience" defaultValue="" aria-invalid={formError?.field === 'experience'} required><option value="" disabled>Выбери вариант</option><option value="none">Нет опыта</option><option value="beginner">Только начинаю</option><option value="creator">Уже создаю контент</option><option value="professional">Есть профессиональный опыт</option></select></label>
              <label><span>Telegram</span><input name="telegram" minLength={5} maxLength={80} autoCapitalize="none" autoComplete="off" placeholder="Например, @anna" aria-invalid={formError?.field === 'telegram'} required /></label>
              <label className="f3-honey" aria-hidden="true">Website<input name="website" tabIndex={-1} autoComplete="off" /></label>
              <label className="legal-consent"><input name="privacyConsent" type="checkbox" required /><span>Мне исполнилось 18 лет, и я соглашаюсь на обработку заявки согласно <a href="/privacy">политике конфиденциальности</a>.</span></label>
              <MetaMeasurementNotice />
              <button className="f3-primary" type="submit" disabled={submitState === 'sending'}>{submitState === 'sending' ? 'Отправляем…' : 'Получить подробности'} <b>→</b></button>
              <p className="f3-privacy">Нажимая кнопку, ты отправляешь данные Europe Agency для ответа на заявку. <a href="/privacy">Подробнее</a></p>
              {submitState === 'error' && formError && <p className="f3-error" role="alert">{formError.message}</p>}
            </form>
          </div>
        )}
      </section>
    </main>
  );
}
