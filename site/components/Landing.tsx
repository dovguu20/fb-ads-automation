'use client';

import { FormEvent, useMemo, useState } from 'react';
import { countries, siteConfig } from '@/content/site';

type Locale = 'uk' | 'ru' | 'ro' | 'en';
type Texts = Record<string, string>;

const uk: Texts = {
  apply: 'Подати заявку', eyebrow: 'ВІДДАЛЕНА СПІВПРАЦЯ · ТІЛЬКИ 18+', titleA: 'Створюй контент.', titleB: 'Розвивай свій стиль.',
  intro: 'Шукаємо повнолітніх дівчат із України, Молдови, Румунії та інших країн Європи для створення звичайного SFW-контенту. Досвід не обов’язковий.',
  time: '2 хвилини · відповідь у Telegram', open: 'НАБІР ВІДКРИТО', remote: 'віддалено', format: 'формат', honest: 'Тільки прозорі умови',
  honestText: 'Конкретні завдання, платформа та схема оплати будуть пояснені й погоджені до початку співпраці.', noExp: 'Без досвіду', support: 'Підтримка команди', flexible: 'Гнучкий графік', adult: 'Тільки 18+',
  how: 'ЯК ЦЕ ПРАЦЮЄ', howTitle: 'Три прості кроки', step1: 'Залиш заявку', step1Text: 'Ім’я, вік, країна та контакт у Telegram.', step2: 'Отримай деталі', step2Text: 'Менеджер пояснить формат, обов’язки та оплату.', step3: 'Прийми рішення', step3Text: 'Жодних зобов’язань до погодження всіх умов.',
  benefits: 'ФОРМАТ СПІВПРАЦІ', benefitsTitle: 'Спокійний старт без зайвого тиску', b1: 'SFW-контент', b1t: 'Звичайний lifestyle та social-контент без оголеності.', b2: 'Віддалена робота', b2t: 'Працюй зі своєї країни у погодженому темпі.', b3: 'Підтримка', b3t: 'Підказки щодо контенту та супровід на старті.',
  formEyebrow: 'ПЕРШИЙ КРОК', formTitle: 'Розкажи трохи про себе', formIntro: 'Залиш контакти — ми напишемо в Telegram і пояснимо деталі без зобов’язань.', name: 'Ім’я', namePh: 'Як до тебе звертатись', age: 'Вік', country: 'Країна проживання', choose: 'Обери країну', telegram: 'Telegram', instagram: 'Instagram (необов’язково)', experience: 'Досвід створення контенту', expChoose: 'Обери варіант', expNone: 'Немає досвіду', expBeginner: 'Починаю', expCreator: 'Вже створюю контент', expPro: 'Професійний досвід', message: 'Коментар (необов’язково)', messagePh: 'Що важливо знати про тебе?', adultCheck: 'Підтверджую, що мені виповнилося 18 років.', privacyCheck: 'Погоджуюся на обробку заявки та передачу її рекрутеру через Telegram відповідно до політики конфіденційності.', analyticsCheck: 'Дозволяю анонімну рекламну аналітику для покращення оголошень (необов’язково).', send: 'Надіслати заявку', sending: 'Надсилаємо…', success: 'Заявку отримано', successText: 'Дякуємо! Менеджер напише тобі в Telegram.', error: 'Не вдалося надіслати. Перевір дані або спробуй ще раз.', privacy: 'Політика конфіденційності', faq: 'ВАЖЛИВІ ВІДПОВІДІ', faqTitle: 'Перед заявкою', q1: 'Це точно 18+?', a1: 'Так. Заявки неповнолітніх не приймаються. Перед співпрацею потрібна перевірка віку.', q2: 'Потрібен досвід?', a2: 'Ні. Головне — відповідальність, готовність навчатись і стабільний зв’язок.', q3: 'Я одразу на щось погоджуюся?', a3: 'Ні. Заявка — лише знайомство. Рішення приймаєш після пояснення всіх умов.',
};

const ru: Texts = {
  ...uk, apply: 'Подать заявку', eyebrow: 'УДАЛЁННОЕ СОТРУДНИЧЕСТВО · ТОЛЬКО 18+', titleA: 'Создавай контент.', titleB: 'Развивай свой стиль.', intro: 'Ищем совершеннолетних девушек из Украины, Молдовы, Румынии и других стран Европы для создания обычного SFW-контента. Опыт не обязателен.', time: '2 минуты · ответ в Telegram', open: 'НАБОР ОТКРЫТ', remote: 'удалённо', honest: 'Только прозрачные условия', honestText: 'Конкретные задачи, платформа и схема оплаты будут объяснены и согласованы до начала сотрудничества.', noExp: 'Без опыта', support: 'Поддержка команды', flexible: 'Гибкий график', how: 'КАК ЭТО РАБОТАЕТ', howTitle: 'Три простых шага', step1: 'Оставь заявку', step1Text: 'Имя, возраст, страна и контакт в Telegram.', step2: 'Получи детали', step2Text: 'Менеджер объяснит формат, обязанности и оплату.', step3: 'Прими решение', step3Text: 'Никаких обязательств до согласования всех условий.', benefits: 'ФОРМАТ СОТРУДНИЧЕСТВА', benefitsTitle: 'Спокойный старт без лишнего давления', b1t: 'Обычный lifestyle и social-контент без обнажённости.', b2: 'Удалённая работа', b2t: 'Работай из своей страны в согласованном темпе.', b3: 'Поддержка', b3t: 'Подсказки по контенту и сопровождение на старте.', formEyebrow: 'ПЕРВЫЙ ШАГ', formTitle: 'Расскажи немного о себе', formIntro: 'Оставь контакты — мы напишем в Telegram и объясним детали без обязательств.', name: 'Имя', namePh: 'Как к тебе обращаться', age: 'Возраст', country: 'Страна проживания', choose: 'Выбери страну', instagram: 'Instagram (необязательно)', experience: 'Опыт создания контента', expChoose: 'Выбери вариант', expNone: 'Нет опыта', expBeginner: 'Начинаю', expCreator: 'Уже создаю контент', expPro: 'Профессиональный опыт', message: 'Комментарий (необязательно)', messagePh: 'Что важно знать о тебе?', adultCheck: 'Подтверждаю, что мне исполнилось 18 лет.', privacyCheck: 'Соглашаюсь на обработку заявки и передачу рекрутеру через Telegram согласно политике конфиденциальности.', analyticsCheck: 'Разрешаю анонимную рекламную аналитику (необязательно).', send: 'Отправить заявку', sending: 'Отправляем…', success: 'Заявка получена', successText: 'Спасибо! Менеджер напишет тебе в Telegram.', error: 'Не удалось отправить. Проверь данные или попробуй ещё раз.', privacy: 'Политика конфиденциальности', faq: 'ВАЖНЫЕ ОТВЕТЫ', faqTitle: 'Перед заявкой', q1: 'Это точно 18+?', a1: 'Да. Заявки несовершеннолетних не принимаются. Перед сотрудничеством нужна проверка возраста.', q2: 'Нужен опыт?', a2: 'Нет. Главное — ответственность, желание учиться и стабильная связь.', q3: 'Я сразу на что-то соглашаюсь?', a3: 'Нет. Заявка — только знакомство. Решение принимаешь после объяснения всех условий.',
};

const ro: Texts = {
  ...uk, apply: 'Aplică acum', eyebrow: 'COLABORARE LA DISTANȚĂ · DOAR 18+', titleA: 'Creează conținut.', titleB: 'Dezvoltă-ți stilul.', intro: 'Căutăm femei adulte din Ucraina, Moldova, România și alte țări europene pentru conținut SFW obișnuit. Experiența nu este obligatorie.', time: '2 minute · răspuns pe Telegram', open: 'RECRUTARE DESCHISĂ', remote: 'la distanță', honest: 'Condiții transparente', honestText: 'Sarcinile, platforma și plata vor fi explicate și agreate înainte de colaborare.', noExp: 'Fără experiență', support: 'Sprijinul echipei', flexible: 'Program flexibil', adult: 'Doar 18+', how: 'CUM FUNCȚIONEAZĂ', howTitle: 'Trei pași simpli', step1: 'Trimite cererea', step1Text: 'Nume, vârstă, țară și Telegram.', step2: 'Primește detaliile', step2Text: 'Managerul explică formatul, sarcinile și plata.', step3: 'Decide', step3Text: 'Nicio obligație înainte de acceptarea condițiilor.', benefits: 'FORMATUL COLABORĂRII', benefitsTitle: 'Un început calm, fără presiune', b1: 'Conținut SFW', b1t: 'Conținut lifestyle și social fără nuditate.', b2: 'Lucru la distanță', b2t: 'Lucrezi din țara ta, într-un ritm agreat.', b3: 'Sprijin', b3t: 'Idei de conținut și ajutor la început.', formEyebrow: 'PRIMUL PAS', formTitle: 'Spune-ne câte ceva despre tine', formIntro: 'Lasă datele — îți scriem pe Telegram și explicăm detaliile fără obligații.', name: 'Nume', namePh: 'Cum să ne adresăm', age: 'Vârsta', country: 'Țara de reședință', choose: 'Alege țara', instagram: 'Instagram (opțional)', experience: 'Experiență în conținut', expChoose: 'Alege o opțiune', expNone: 'Fără experiență', expBeginner: 'Începătoare', expCreator: 'Creez deja conținut', expPro: 'Experiență profesională', message: 'Comentariu (opțional)', messagePh: 'Ce ar trebui să știm?', adultCheck: 'Confirm că am cel puțin 18 ani.', privacyCheck: 'Sunt de acord cu prelucrarea cererii și transmiterea ei recrutorului prin Telegram.', analyticsCheck: 'Permit analiza publicitară anonimă (opțional).', send: 'Trimite cererea', sending: 'Se trimite…', success: 'Cerere primită', successText: 'Mulțumim! Managerul îți va scrie pe Telegram.', error: 'Trimiterea a eșuat. Verifică datele și încearcă din nou.', privacy: 'Politica de confidențialitate', faq: 'RĂSPUNSURI IMPORTANTE', faqTitle: 'Înainte să aplici', q1: 'Este strict 18+?', a1: 'Da. Cererile minorilor nu sunt acceptate. Vârsta va fi verificată înainte de colaborare.', q2: 'Am nevoie de experiență?', a2: 'Nu. Contează responsabilitatea, dorința de a învăța și comunicarea stabilă.', q3: 'Mă obligă cererea la ceva?', a3: 'Nu. Cererea este doar primul contact. Decizi după ce afli toate condițiile.',
};

const en: Texts = {
  ...uk, apply: 'Apply now', eyebrow: 'REMOTE COLLABORATION · ADULTS 18+ ONLY', titleA: 'Create content.', titleB: 'Grow your style.', intro: 'We are looking for adult women in Ukraine, Moldova, Romania and other European countries to create regular SFW content. No experience required.', time: '2 minutes · reply on Telegram', open: 'APPLICATIONS OPEN', remote: 'remote', honest: 'Transparent terms only', honestText: 'The exact tasks, platform and compensation will be explained and agreed before any work begins.', noExp: 'No experience needed', support: 'Team support', flexible: 'Flexible schedule', adult: 'Adults 18+ only', how: 'HOW IT WORKS', howTitle: 'Three simple steps', step1: 'Send an application', step1Text: 'Your name, age, country and Telegram.', step2: 'Get the details', step2Text: 'A manager explains the format, tasks and pay.', step3: 'Make your decision', step3Text: 'No commitment before you agree to every term.', benefits: 'COLLABORATION FORMAT', benefitsTitle: 'A calm start without pressure', b1: 'SFW content', b1t: 'Regular lifestyle and social content without nudity.', b2: 'Remote work', b2t: 'Work from your country at an agreed pace.', b3: 'Support', b3t: 'Content guidance and help during onboarding.', formEyebrow: 'FIRST STEP', formTitle: 'Tell us a little about yourself', formIntro: 'Leave your details — we will message you on Telegram and explain everything with no obligation.', name: 'Name', namePh: 'What should we call you?', age: 'Age', country: 'Country of residence', choose: 'Choose a country', instagram: 'Instagram (optional)', experience: 'Content experience', expChoose: 'Choose an option', expNone: 'No experience', expBeginner: 'Just starting', expCreator: 'Already creating content', expPro: 'Professional experience', message: 'Note (optional)', messagePh: 'What should we know about you?', adultCheck: 'I confirm that I am at least 18 years old.', privacyCheck: 'I agree to application processing and delivery to the recruiter through Telegram under the privacy policy.', analyticsCheck: 'I allow anonymous ad analytics (optional).', send: 'Send application', sending: 'Sending…', success: 'Application received', successText: 'Thank you! A manager will message you on Telegram.', error: 'Could not send. Check your details and try again.', privacy: 'Privacy policy', faq: 'IMPORTANT ANSWERS', faqTitle: 'Before you apply', q1: 'Is this strictly 18+?', a1: 'Yes. Applications from minors are not accepted. Age verification is required before collaboration.', q2: 'Do I need experience?', a2: 'No. Reliability, willingness to learn and consistent communication matter most.', q3: 'Does applying commit me to anything?', a3: 'No. The application is just an introduction. You decide after all terms are explained.',
};

const copy: Record<Locale, Texts> = { uk, ru, ro, en };
const localeLabels: Record<Locale, string> = { uk: 'UA', ru: 'RU', ro: 'RO', en: 'EN' };

export default function Landing() {
  const [locale, setLocale] = useState<Locale>('uk');
  const [state, setState] = useState<'idle' | 'sending' | 'success' | 'error'>('idle');
  const t = copy[locale];
  const tracking = useMemo(() => {
    if (typeof window === 'undefined') return {};
    const params = new URLSearchParams(window.location.search);
    return { utmSource: params.get('utm_source'), utmMedium: params.get('utm_medium'), utmCampaign: params.get('utm_campaign'), utmContent: params.get('utm_content'), utmTerm: params.get('utm_term'), fbclid: params.get('fbclid') };
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setState('sending');
    const target = event.currentTarget;
    const form = new FormData(target);
    const payload = { name: form.get('name'), age: Number(form.get('age')), country: form.get('country'), telegram: form.get('telegram'), instagram: form.get('instagram'), experience: form.get('experience'), message: form.get('message'), website: form.get('website'), language: locale, adultConfirmed: form.get('adultConfirmed') === 'on', privacyConsent: form.get('privacyConsent') === 'on', analyticsConsent: form.get('analyticsConsent') === 'on', landingVariant: siteConfig.launchVariant, ...tracking };
    try {
      const response = await fetch('/api/leads', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
      const result = await response.json() as { ok?: boolean };
      if (response.ok && result.ok) { target.reset(); setState('success'); } else setState('error');
    } catch { setState('error'); }
  }

  return (
    <main>
      <nav className="nav shell" aria-label="Primary navigation">
        <a className="brand" href="#top"><span className="brandMark">S</span><span>STUDIO MODELS</span></a>
        <div className="navRight">
          <div className="localeSwitch" aria-label="Language">
            {(Object.keys(localeLabels) as Locale[]).map((item) => (
              <button key={item} className={locale === item ? 'active' : ''} onClick={() => setLocale(item)} type="button">{localeLabels[item]}</button>
            ))}
          </div>
          <a className="navCta" href="#apply">{t.apply}</a>
        </div>
      </nav>

      <section className="hero shell" id="top">
        <div className="heroCopy">
          <p className="eyebrow">{t.eyebrow}</p>
          <h1>{t.titleA}<br /><span>{t.titleB}</span></h1>
          <p className="heroText">{t.intro}</p>
          <div className="heroActions"><a className="button primary" href="#apply">{t.apply}</a><span className="microcopy">{t.time}</span></div>
        </div>
        <aside className="heroCard">
          <div className="cardGlow" /><span className="status"><i /> {t.open}</span><div className="monogram">18+</div>
          <div className="cardGrid"><div><strong>100%</strong><span>{t.remote}</span></div><div><strong>SFW</strong><span>{t.format}</span></div></div>
          <p><strong>{t.honest}.</strong> {t.honestText}</p>
        </aside>
      </section>

      <section className="trustStrip"><div className="shell trustItems"><span>{t.noExp}</span><span>{t.support}</span><span>{t.flexible}</span><span>{t.adult}</span></div></section>

      <section className="section shell">
        <div className="sectionHead"><p className="eyebrow">{t.how}</p><h2>{t.howTitle}</h2></div>
        <div className="steps">
          <article><b>01</b><h3>{t.step1}</h3><p>{t.step1Text}</p></article>
          <article><b>02</b><h3>{t.step2}</h3><p>{t.step2Text}</p></article>
          <article><b>03</b><h3>{t.step3}</h3><p>{t.step3Text}</p></article>
        </div>
      </section>

      <section className="benefitSection"><div className="shell">
        <div className="sectionHead"><p className="eyebrow">{t.benefits}</p><h2>{t.benefitsTitle}</h2></div>
        <div className="benefitGrid">
          <article><span>01</span><h3>{t.b1}</h3><p>{t.b1t}</p></article>
          <article><span>02</span><h3>{t.b2}</h3><p>{t.b2t}</p></article>
          <article><span>03</span><h3>{t.b3}</h3><p>{t.b3t}</p></article>
        </div>
      </div></section>

      <section className="applySection shell" id="apply">
        <div className="applyCopy"><p className="eyebrow">{t.formEyebrow}</p><h2>{t.formTitle}</h2><p>{t.formIntro}</p><div className="privacyNote"><strong>18+</strong><span>{t.honestText}</span></div></div>
        <div className="formCard">
          {state === 'success' ? (
            <div className="successBox" role="status"><span>✓</span><h3>{t.success}</h3><p>{t.successText}</p><button className="textButton" onClick={() => setState('idle')}>{t.apply}</button></div>
          ) : (
            <form method="post" action="/api/leads" onSubmit={submit}>
              <div className="fieldGrid">
                <label>{t.name}<input name="name" placeholder={t.namePh} minLength={2} maxLength={80} required /></label>
                <label>{t.age}<input name="age" type="number" inputMode="numeric" min="18" max="99" placeholder="18+" required /></label>
                <label className="wide">{t.country}<select name="country" defaultValue="" required><option value="" disabled>{t.choose}</option>{countries.map(([code, name]) => <option value={code} key={code}>{name}</option>)}</select></label>
                <label>{t.telegram}<input name="telegram" placeholder="@username" autoCapitalize="none" minLength={5} required /></label>
                <label>{t.instagram}<input name="instagram" placeholder="@username" autoCapitalize="none" /></label>
                <label className="wide">{t.experience}<select name="experience" defaultValue="" required><option value="" disabled>{t.expChoose}</option><option value="none">{t.expNone}</option><option value="beginner">{t.expBeginner}</option><option value="creator">{t.expCreator}</option><option value="professional">{t.expPro}</option></select></label>
                <label className="wide">{t.message}<textarea name="message" placeholder={t.messagePh} maxLength={600} /></label>
                <label className="honey" aria-hidden="true">Website<input name="website" tabIndex={-1} autoComplete="off" /></label>
              </div>
              <div className="checks">
                <label><input name="adultConfirmed" type="checkbox" required /><span>{t.adultCheck}</span></label>
                <label><input name="privacyConsent" type="checkbox" required /><span>{t.privacyCheck} <a href="/privacy">{t.privacy}</a></span></label>
                <label><input name="analyticsConsent" type="checkbox" /><span>{t.analyticsCheck}</span></label>
              </div>
              <button className="button primary submit" type="submit" disabled={state === 'sending'}>{state === 'sending' ? t.sending : t.send}</button>
              {state === 'error' && <p className="formError" role="alert">{t.error}</p>}
            </form>
          )}
        </div>
      </section>

      <section className="faq shell">
        <div className="sectionHead"><p className="eyebrow">{t.faq}</p><h2>{t.faqTitle}</h2></div>
        <div className="faqList"><details><summary>{t.q1}</summary><p>{t.a1}</p></details><details><summary>{t.q2}</summary><p>{t.a2}</p></details><details><summary>{t.q3}</summary><p>{t.a3}</p></details></div>
      </section>

      <footer><div className="shell footerInner"><div className="brand"><span className="brandMark">S</span><span>STUDIO MODELS</span></div><p>© 2026 · Adults 18+ only · SFW content</p><span className="legal-links"><a href="/privacy">{t.privacy}</a><a href="/terms">Terms</a><a href="/data-deletion">Data deletion</a></span></div></footer>
    </main>
  );
}
