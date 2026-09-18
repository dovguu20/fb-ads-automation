'use client';

import { FormEvent, useMemo, useState } from 'react';
import { focusLeadFormError, getLeadFormError, type LeadFormError } from '@/lib/form-error';
import { hasAnalyticsConsent, readAnalyticsConsent } from '@/lib/analytics-consent';
import { trackMetaLead } from '@/lib/meta';
import MetaMeasurementNotice from '@/components/MetaMeasurementNotice';

type Props = { variant: 'f1-a' | 'f1-b' };
type SubmitState = 'idle' | 'sending' | 'success' | 'error';

const allowedGeo = new Set(['UA', 'MD', 'RO', 'PL', 'CZ', 'SK', 'HU', 'BG', 'LT', 'LV', 'EE', 'DE', 'AT', 'NL', 'BE', 'FR', 'ES', 'PT', 'IT', 'IE', 'DK', 'SE', 'FI', 'NO', 'IS', 'HR', 'SI', 'GR', 'CY', 'MT', 'LU', 'CH', 'GB']);

export default function FunnelOne({ variant }: Props) {
  const [state, setState] = useState<SubmitState>('idle');
  const [formError, setFormError] = useState<LeadFormError | null>(null);
  const isEditorial = variant === 'f1-a';
  const tracking = useMemo(() => {
    if (typeof window === 'undefined') return { country: 'PL' };
    const params = new URLSearchParams(window.location.search);
    const requestedGeo = (params.get('geo') || params.get('country') || 'PL').toUpperCase();
    return {
      country: allowedGeo.has(requestedGeo) ? requestedGeo : 'PL',
      utmSource: params.get('utm_source'),
      utmMedium: params.get('utm_medium'),
      utmCampaign: params.get('utm_campaign'),
      utmContent: params.get('utm_content'),
      utmTerm: params.get('utm_term'),
      fbclid: params.get('fbclid'),
    };
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    setFormError(null);
    setState('sending');
    const form = new FormData(event.currentTarget);
    const age = Number(form.get('age'));
    const privacyConsent = form.get('privacyConsent') === 'on';
    const payload = {
      name: form.get('name'),
      age,
      telegram: form.get('telegram'),
      instagram: '',
      experience: form.get('experience'),
      message: '',
      website: form.get('website'),
      language: 'ru',
      adultConfirmed: privacyConsent && Number.isInteger(age) && age >= 18,
      privacyConsent,
      analyticsConsent: hasAnalyticsConsent(),
      metaMeasurementOptOut: readAnalyticsConsent() === 'denied',
      landingVariant: variant,
      ...tracking,
    };

    try {
      const response = await fetch('/api/leads', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const result = await response.json() as { ok?: boolean; leadId?: string; duplicate?: boolean; error?: string };
      const succeeded = response.ok && result.ok;
      if (succeeded && result.leadId && !result.duplicate) trackMetaLead(result.leadId);
      if (!succeeded) {
        const nextError = getLeadFormError(result.error);
        setFormError(nextError);
        requestAnimationFrame(() => focusLeadFormError(formElement, nextError));
      }
      setState(succeeded ? 'success' : 'error');
    } catch {
      setFormError(getLeadFormError());
      setState('error');
    }
  }

  return (
    <main className={`f1-page ${isEditorial ? 'f1-editorial' : 'f1-glass'}`}>
      <div className="f1-ambient ambient-a" />
      <div className="f1-ambient ambient-b" />
      <nav className="f1-nav">
        <a className="f1-brand" href="#top"><span>EA</span><b>Europe Agency</b></a>
        <a className="f1-nav-cta" href="#apply">Подать заявку</a>
      </nav>

      <section className="f1-hero" id="top">
        <div className="f1-hero-copy">
          <p className="f1-kicker">EUROPE AGENCY · РАБОТА ОНЛАЙН · 18+</p>
          <h1>Ищем моделей<br />для <em>Онлифанс</em></h1>
          <p className="f1-salary"><span>З/П от <b>3000$</b> до <b>10000$</b></span><small>в месяц и больше</small></p>
          <p className="f1-lead">Раз в месяц снимаешь фото и видео по готовому контент-плану. Достаточно смартфона, опыт не нужен: обучаем с нуля. Полная анонимность и поддержка 24/7.</p>
          <a className="f1-main-cta" href="#apply"><span>Оставить заявку</span><b>↗</b></a>
          <div className="f1-micro"><span>4 коротких вопроса</span><i /><span>ответ в Telegram</span></div>
        </div>

        <div className="f1-art" aria-hidden="true">
          {isEditorial ? (
            <>
              <div className="editorial-ring ring-one" /><div className="editorial-ring ring-two" />
              <div className="editorial-seal"><span>EA</span><small>EUROPE</small></div>
              <i className="art-tag tag-one">creative</i><i className="art-tag tag-two">online</i><i className="art-tag tag-three">freedom</i>
            </>
          ) : (
            <>
              <div className="glass-sphere sphere-one" /><div className="glass-sphere sphere-two" />
              <div className="glass-panel panel-back"><span>03</span><b>Telegram</b></div>
              <div className="glass-panel panel-mid"><span>02</span><b>Знакомство</b></div>
              <div className="glass-panel panel-front"><span>01</span><b>Твоя заявка</b><small>меньше минуты</small></div>
            </>
          )}
        </div>
      </section>

      <section className="f1-proof" aria-label="Опыт Europe Agency">
        <article><strong>6 лет</strong><span>работаем с моделями</span></article>
        <article><strong>200+</strong><span>моделей по всему миру</span></article>
        <article><strong>10 000$</strong><span>выплаты в месяц: от 3000$ до 10 000$ и больше</span></article>
        <article><strong>27 000$+</strong><span>самая большая ЗП нашей модели за месяц</span></article>
      </section>

      <section className="f1-fit">
        <p className="f1-kicker">ЧТО НУЖНО ДЕЛАТЬ</p>
        <div className="f1-fit-copy">
          <h2>Одна плановая съёмка.<br />Контент на месяц.</h2>
          <p>Раз в месяц команда готовит понятный контент-план. Ты снимаешь материал на смартфон и передаёшь его менеджеру. Все технические детали и примеры получишь до начала.</p>
        </div>
        <div className="f1-plan" aria-label="План работы">
          <span>контент-план</span><i>→</i><span>съёмка</span><i>→</i><span>готово</span>
        </div>
      </section>

      <section className="f1-benefits" aria-label="Преимущества">
        <article><span>01</span><h2>Высокий доход</h2><p>От 3000$ до 10000$ в месяц и больше. Процентная модель, аванс после первых двух недель.</p></article>
        <article><span>02</span><h2>Гибкий график</h2><p>Работай когда удобно, из любой точки мира. Одна плановая съёмка в месяц.</p></article>
        <article><span>03</span><h2>Поддержка 24/7</h2><p>Личный менеджер на связи и помощь на каждом этапе.</p></article>
        <article><span>04</span><h2>Полная анонимность</h2><p>Твоя безопасность — наш приоритет. Менеджер подробно объяснит, как это устроено.</p></article>
        <article><span>05</span><h2>Профессиональное продвижение</h2><p>Поможем тебе расти и зарабатывать больше.</p></article>
      </section>

      <section className="f1-support">
        <div className="f1-support-copy">
          <p className="f1-kicker">ПОДДЕРЖКА EUROPE AGENCY</p>
          <h2>Команда помогает<br />не только с контентом</h2>
          <p>У каждой модели есть доступ к специалистам, которые помогают чувствовать себя увереннее, развиваться и сохранять комфортный рабочий ритм.</p>
        </div>
        <div className="f1-support-grid">
          <article><span>01</span><b>Личный психолог</b></article>
          <article><span>02</span><b>Диетолог</b></article>
          <article><span>03</span><b>Преподаватель английского</b></article>
          <article><span>04</span><b>Фитнес-тренер</b></article>
          <article className="f1-apartment"><span>+</span><div><b>Апартаменты для съёмок</b><p>При необходимости агентство оплачивает подходящее пространство для создания контента.</p></div></article>
        </div>
      </section>

      <section className="f1-steps">
        <p className="f1-kicker">КАК ВСЁ НАЧИНАЕТСЯ</p>
        <div className="f1-step-list">
          <article><b>01</b><div><h2>Оставляешь заявку</h2><p>Имя, возраст, опыт и Telegram. Никаких длинных анкет.</p></div></article>
          <article><b>02</b><div><h2>Получаешь подробности</h2><p>Менеджер объясняет формат, контент-план, процентную модель и условия аванса.</p></div></article>
          <article><b>03</b><div><h2>Принимаешь решение</h2><p>Сначала узнаёшь условия и задаёшь вопросы. Затем решаешь, подходит ли тебе сотрудничество.</p></div></article>
        </div>
      </section>

      <section className="f1-apply" id="apply">
        <div className="f1-form-heading">
          <p className="f1-kicker">ПЕРВЫЙ ШАГ</p>
          <h2>Стань частью<br />успешной команды</h2>
          <p>Оставляй заявку, если тебе 18+ и подходит одна съёмка в месяц. Менеджер напишет в Telegram, расскажет все условия и ответит на вопросы.</p>
        </div>

        <div className="f1-form-card">
          {state === 'success' ? (
            <div className="f1-success" role="status">
              <span>✓</span><p>Заявка получена</p>
              <h3>Теперь напиши нам<br />в Telegram</h3>
              <a href="https://t.me/Agency_EU" rel="noreferrer" target="_blank">Открыть Telegram ↗</a>
            </div>
          ) : (
            <form method="post" action="/api/leads" onSubmit={submit} onChange={() => { if (formError) { setFormError(null); setState('idle'); } }}>
              <label><span>01 · Имя</span><input name="name" minLength={2} maxLength={80} placeholder="Как к тебе обращаться?" autoComplete="name" aria-invalid={formError?.field === 'name'} required /></label>
              <label><span>02 · Возраст</span><input name="age" type="number" min="18" max="99" inputMode="numeric" placeholder="Твой возраст" aria-invalid={formError?.field === 'age'} required /></label>
              <label><span>03 · Опыт</span><select name="experience" defaultValue="" aria-invalid={formError?.field === 'experience'} required><option value="" disabled>Выбери вариант</option><option value="none">Нет опыта</option><option value="beginner">Только начинаю</option><option value="creator">Уже создаю контент</option><option value="professional">Есть профессиональный опыт</option></select></label>
              <label><span>04 · Telegram</span><input name="telegram" minLength={5} maxLength={80} placeholder="Например, @anna" autoCapitalize="none" autoComplete="off" aria-invalid={formError?.field === 'telegram'} required /></label>
              <label className="f1-honey" aria-hidden="true">Website<input name="website" tabIndex={-1} autoComplete="off" /></label>
              <label className="legal-consent"><input name="privacyConsent" type="checkbox" required /><span>Мне исполнилось 18 лет, и я соглашаюсь на обработку заявки согласно <a href="/privacy">политике конфиденциальности</a>.</span></label>
              <MetaMeasurementNotice />
              <button className="f1-submit" type="submit" disabled={state === 'sending'}>{state === 'sending' ? 'Отправляем…' : 'Отправить заявку'} <span>→</span></button>
              <p className="f1-privacy-note">Нажимая кнопку, ты отправляешь данные Europe Agency для ответа на заявку. <a href="/privacy">Подробнее</a></p>
              {state === 'error' && formError && <p className="f1-error" role="alert">{formError.message}</p>}
            </form>
          )}
        </div>
      </section>

      <footer className="f1-footer"><a className="f1-brand" href="#top"><span>EA</span><b>Europe Agency</b></a><span className="legal-links"><a href="/privacy">Конфиденциальность</a><a href="/terms">Условия</a><a href="/data-deletion">Удаление данных</a></span></footer>
    </main>
  );
}
