'use client';

import { FormEvent, useMemo, useState } from 'react';
import { focusLeadFormError, getLeadFormError, type LeadFormError } from '@/lib/form-error';
import { hasAnalyticsConsent, readAnalyticsConsent } from '@/lib/analytics-consent';
import { trackMetaLead } from '@/lib/meta';
import MetaMeasurementNotice from '@/components/MetaMeasurementNotice';

type Props = { variant: 'f5-a' | 'f5-b' };
type SubmitState = 'idle' | 'sending' | 'success' | 'error';

const allowedGeo = new Set(['UA', 'MD', 'RO', 'PL', 'CZ', 'SK', 'HU', 'BG', 'LT', 'LV', 'EE', 'DE', 'AT', 'NL', 'BE', 'FR', 'ES', 'PT', 'IT', 'IE', 'DK', 'SE', 'FI', 'NO', 'IS', 'HR', 'SI', 'GR', 'CY', 'MT', 'LU', 'CH', 'GB']);

export default function FunnelApplyFirst({ variant }: Props) {
  const [submitState, setSubmitState] = useState<SubmitState>('idle');
  const [formError, setFormError] = useState<LeadFormError | null>(null);
  const isEditorial = variant === 'f5-a';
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
      message: 'Заявка после просмотра условий F5', website: form.get('website'), language: 'ru',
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
    <main className={`f5-page ${isEditorial ? 'f5-editorial' : 'f5-glass'}`}>
      <div className="f5-aura aura-one" /><div className="f5-aura aura-two" />
      <header className="f5-header">
        <div className="f5-brand"><span>EA</span><b>Europe Agency</b></div>
        <span className="f5-time">Заявка за 40 секунд</span>
      </header>

      <section className="f5-first">
        <div className="f5-copy">
          <p>EUROPE AGENCY · РАБОТА ОНЛАЙН · 18+</p>
          <h1>Ищем моделей<br />для <em>Онлифанс</em></h1>
          <div className="f5-income"><small>З/П МОДЕЛЕЙ</small><strong>от 3000$ до 10000$ в месяц</strong><span>и больше · самая большая ЗП нашей модели 27 000$+</span></div>
          <div className="f5-summary">
            <span><i>01</i><b>Высокий доход</b></span>
            <span><i>02</i><b>Гибкий график: одна съёмка в месяц</b></span>
            <span><i>03</i><b>Поддержка 24/7</b></span>
            <span><i>04</i><b>Полная анонимность</b></span>
            <span><i>05</i><b>Профессиональное продвижение</b></span>
          </div>
          <a className="f5-hero-cta" href="#conditions">Посмотреть все условия <b>↓</b></a>
        </div>

        <div className="f5-support-card" id="conditions">
          <small>ВСЁ ДЛЯ КОМФОРТНОГО СТАРТА</small>
          <h2>Поддержка<br />Europe Agency</h2>
          <div>
            <span><i>01</i><b>Личный менеджер 24/7</b></span>
            <span><i>02</i><b>Психолог и диетолог</b></span>
            <span><i>03</i><b>Английский и фитнес-тренер</b></span>
            <span><i>04</i><b>Апартаменты для съёмок</b></span>
          </div>
        </div>
      </section>

      <section className="f5-proof">
        <article><strong>6 лет</strong><span>работаем с моделями</span></article>
        <article><strong>200+</strong><span>моделей по всему миру</span></article>
        <article><strong>2 недели</strong><span>до возможности получить аванс</span></article>
      </section>

      <section className="f5-after">
        <p>ЧТО БУДЕТ ПОСЛЕ ЗАЯВКИ</p>
        <div>
          <article><span>01</span><h2>Менеджер напишет в Telegram</h2><p>Расскажет о формате, оплате и ответит на твои вопросы.</p></article>
          <article><span>02</span><h2>Ты узнаешь все условия</h2><p>Сначала получаешь полную информацию, потом принимаешь решение.</p></article>
          <article><span>03</span><h2>Команда поможет начать</h2><p>Контент-план, обучение, специалисты и апартаменты для съёмок предоставляются агентством.</p></article>
        </div>
      </section>

      <section className="f5-apply" id="apply">
        <div className="f5-form-card">
          {submitState === 'success' ? (
            <div className="f5-success" role="status"><span>✓</span><small>ЗАЯВКА ПРИНЯТА</small><h2>Напиши нам<br />в Telegram</h2><p>Менеджер лично расскажет детали.</p><a href="https://t.me/Agency_EU" target="_blank" rel="noreferrer">Открыть Telegram <b>↗</b></a></div>
          ) : (
            <>
              <div className="f5-form-title"><small>ТЕПЕРЬ МОЖНО ПОЗНАКОМИТЬСЯ</small><h2>Стань частью успешной команды</h2><p>Менеджер ответит в Telegram и объяснит остальные детали.</p></div>
              <form method="post" action="/api/leads" onSubmit={submit} onChange={() => { if (formError) { setFormError(null); setSubmitState('idle'); } }}>
                <label><span>Имя</span><input name="name" minLength={2} maxLength={80} autoComplete="name" placeholder="Как к тебе обращаться?" aria-invalid={formError?.field === 'name'} required /></label>
                <label><span>Возраст</span><input name="age" type="number" min="18" max="99" inputMode="numeric" placeholder="Твой возраст" aria-invalid={formError?.field === 'age'} required /></label>
                <label><span>Опыт</span><select name="experience" defaultValue="" aria-invalid={formError?.field === 'experience'} required><option value="" disabled>Выбери вариант</option><option value="none">Нет опыта</option><option value="beginner">Только начинаю</option><option value="creator">Уже создаю контент</option><option value="professional">Есть профессиональный опыт</option></select></label>
                <label><span>Telegram</span><input name="telegram" minLength={5} maxLength={80} autoCapitalize="none" autoComplete="off" placeholder="Например, @anna" aria-invalid={formError?.field === 'telegram'} required /></label>
                <label className="f5-honey" aria-hidden="true">Website<input name="website" tabIndex={-1} autoComplete="off" /></label>
                <label className="legal-consent"><input name="privacyConsent" type="checkbox" required /><span>Мне исполнилось 18 лет, и я соглашаюсь на обработку заявки согласно <a href="/privacy">политике конфиденциальности</a>.</span></label>
                <MetaMeasurementNotice />
                <button type="submit" disabled={submitState === 'sending'}>{submitState === 'sending' ? 'Отправляем…' : 'Получить подробности'} <b>→</b></button>
                <p className="f5-privacy">Нажимая кнопку, ты отправляешь данные Europe Agency для ответа на заявку. <a href="/privacy">Подробнее</a></p>
                {submitState === 'error' && formError && <p className="f5-error" role="alert">{formError.message}</p>}
              </form>
            </>
          )}
        </div>
      </section>

      <footer className="f5-footer"><span>Europe Agency · Europe</span><span className="legal-links"><a href="/privacy">Конфиденциальность</a><a href="/terms">Условия</a><a href="/data-deletion">Удаление данных</a></span></footer>
    </main>
  );
}
