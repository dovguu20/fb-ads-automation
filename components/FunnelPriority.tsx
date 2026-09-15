'use client';

import { FormEvent, useMemo, useState } from 'react';
import { focusLeadFormError, getLeadFormError, type LeadFormError } from '@/lib/form-error';
import { hasAnalyticsConsent, readAnalyticsConsent } from '@/lib/analytics-consent';
import { trackMetaLead } from '@/lib/meta';
import MetaMeasurementNotice from '@/components/MetaMeasurementNotice';

type Props = { variant: 'f4-a' | 'f4-b' };
type SubmitState = 'idle' | 'sending' | 'success' | 'error';

const allowedGeo = new Set(['UA', 'MD', 'RO', 'PL', 'CZ', 'SK', 'HU', 'BG', 'LT', 'LV', 'EE', 'DE', 'AT', 'NL', 'BE', 'FR', 'ES', 'PT', 'IT', 'IE', 'DK', 'SE', 'FI', 'NO', 'IS', 'HR', 'SI', 'GR', 'CY', 'MT', 'LU', 'CH', 'GB']);

export default function FunnelPriority({ variant }: Props) {
  const [submitState, setSubmitState] = useState<SubmitState>('idle');
  const [formError, setFormError] = useState<LeadFormError | null>(null);
  const isEditorial = variant === 'f4-a';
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
      telegram: form.get('telegram'), instagram: '', experience: form.get('experience'),
      message: 'Короткий лендинг F4', website: form.get('website'), language: 'ru',
      adultConfirmed: privacyConsent && Number.isInteger(age) && age >= 18,
      privacyConsent, analyticsConsent: hasAnalyticsConsent(),
      metaMeasurementOptOut: readAnalyticsConsent() === 'denied', landingVariant: variant, ...tracking,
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

  return (
    <main className={`f4-page ${isEditorial ? 'f4-editorial' : 'f4-glass'}`}>
      <div className="f4-glow glow-one" /><div className="f4-glow glow-two" />
      <header className="f4-header">
        <a className="f4-brand" href="#top"><span>EA</span><b>Europe Agency</b></a>
        <a className="f4-header-cta" href="#apply">Оставить заявку</a>
      </header>

      <section className="f4-hero" id="top">
        <p>СОЗДАНИЕ ФОТО И ВИДЕОКОНТЕНТА</p>
        <h1>Создавай контент.<br /><em>Зарабатывай.</em></h1>
        <p className="f4-lead">Работа на Онлике без сложного старта: один раз в месяц снимаешь контент по готовому плану. Достаточно обычного смартфона, опыт не нужен.</p>
        <a className="f4-main-cta" href="#apply">Узнать подробности <b>↓</b></a>
        <div className="f4-trust"><span><strong>6 лет</strong> опыта</span><i /><span><strong>200+</strong> моделей</span></div>
      </section>

      <section className="f4-pay">
        <small>ВЫПЛАТЫ МОДЕЛЕЙ В МЕСЯЦ</small><strong>от $1 000<br />до $5 000</strong><p>Рекордный результат за месяц: <b>$25 600</b></p>
      </section>

      <section className="f4-info" aria-label="Главные условия">
        <article><span>01</span><div><small>ЧТО НУЖНО ДЕЛАТЬ</small><h2>Контент один раз в месяц</h2><p>Получаешь понятный план, снимаешь фото и видео на смартфон, передаёшь материал менеджеру.</p></div></article>
        <article><span>02</span><div><small>КАК НАЧАТЬ</small><h2>Обучаем с нуля</h2><p>Опыт и профессиональная камера не нужны. Команда объясняет процесс и остаётся на связи.</p></div></article>
        <article><span>03</span><div><small>ОПЛАТА И ПОДДЕРЖКА</small><h2>Процент и аванс</h2><p>После двух недель доступен аванс. Также предоставляем психолога, диетолога, английский, фитнес-тренера и апартаменты для съёмок.</p></div></article>
      </section>

      <a className="f4-repeat-cta" href="#apply">Мне подходит <b>→</b></a>

      <section className="f4-apply" id="apply">
        {submitState === 'success' ? (
          <div className="f4-success" role="status"><span>✓</span><small>ЗАЯВКА ПРИНЯТА</small><h2>Напиши нам<br />в Telegram</h2><p>Менеджер расскажет остальные детали лично.</p><a href="https://t.me/Agency_EU" target="_blank" rel="noreferrer">Открыть Telegram <b>↗</b></a></div>
        ) : (
          <>
            <div className="f4-form-copy"><small>КОРОТКАЯ ЗАЯВКА</small><h2>Узнай все детали<br />в Telegram</h2><p>Заполни четыре поля. Менеджер лично ответит и объяснит условия сотрудничества.</p></div>
            <form method="post" action="/api/leads" onSubmit={submit} onChange={() => { if (formError) { setFormError(null); setSubmitState('idle'); } }}>
              <label><span>Имя</span><input name="name" minLength={2} maxLength={80} autoComplete="name" placeholder="Как к тебе обращаться?" aria-invalid={formError?.field === 'name'} required /></label>
              <label><span>Возраст</span><input name="age" type="number" min="18" max="99" inputMode="numeric" placeholder="Твой возраст" aria-invalid={formError?.field === 'age'} required /></label>
              <label><span>Опыт</span><select name="experience" defaultValue="" aria-invalid={formError?.field === 'experience'} required><option value="" disabled>Выбери вариант</option><option value="none">Нет опыта</option><option value="beginner">Только начинаю</option><option value="creator">Уже создаю контент</option><option value="professional">Есть профессиональный опыт</option></select></label>
              <label><span>Telegram</span><input name="telegram" minLength={5} maxLength={80} autoCapitalize="none" autoComplete="off" placeholder="Например, @anna" aria-invalid={formError?.field === 'telegram'} required /></label>
              <label className="f4-honey" aria-hidden="true">Website<input name="website" tabIndex={-1} autoComplete="off" /></label>
              <label className="legal-consent"><input name="privacyConsent" type="checkbox" required /><span>Мне исполнилось 18 лет, и я соглашаюсь на обработку заявки согласно <a href="/privacy">политике конфиденциальности</a>.</span></label>
              <MetaMeasurementNotice />
              <button type="submit" disabled={submitState === 'sending'}>{submitState === 'sending' ? 'Отправляем…' : 'Получить подробности'} <b>→</b></button>
              <p className="f4-privacy">Нажимая кнопку, ты отправляешь данные Europe Agency для ответа на заявку. <a href="/privacy">Подробнее</a></p>
              {submitState === 'error' && formError && <p className="f4-error" role="alert">{formError.message}</p>}
            </form>
          </>
        )}
      </section>

      <footer className="f4-footer"><span>Europe Agency · Europe</span><span className="legal-links"><a href="/privacy">Конфиденциальность</a><a href="/terms">Условия</a><a href="/data-deletion">Удаление данных</a></span></footer>
    </main>
  );
}
