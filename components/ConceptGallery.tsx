'use client';

import { useState } from 'react';

type ConceptId = 'editorial' | 'glass' | 'digital';

const concepts: Array<{ id: ConceptId; number: string; name: string; note: string }> = [
  { id: 'editorial', number: '01', name: 'Editorial Pearl', note: 'Теплий, жіночний, преміальний' },
  { id: 'glass', number: '02', name: 'Liquid Night', note: 'Технологічний, атмосферний, сміливий' },
  { id: 'digital', number: '03', name: 'Digital Pop', note: 'Яскравий, молодий, енергійний' },
];

function Brand({ light = false }: { light?: boolean }) {
  return (
    <div className={`concept-brand ${light ? 'is-light' : ''}`}>
      <span className="concept-brand-mark">EA</span>
      <span>Europe Agency</span>
    </div>
  );
}

function EditorialPhone() {
  return (
    <div className="phone concept-editorial">
      <div className="phone-screen">
        <div className="editorial-grain" />
        <header className="concept-nav"><Brand /><span className="concept-menu">RU · Меню</span></header>
        <div className="editorial-hero">
          <p className="concept-kicker">ОНЛАЙН-СОТРУДНИЧЕСТВО · EUROPE</p>
          <h2>Создавай.<br />Развивайся.<br /><em>Зарабатывай.</em></h2>
          <p className="concept-copy">Новый формат работы с контентом и поддержкой команды на каждом этапе.</p>
          <a className="editorial-cta" href="#editorial-form"><span>Начать</span><b>↗</b></a>
          <div className="editorial-orbit" aria-hidden="true">
            <span className="orbit-word word-one">creative</span>
            <span className="orbit-word word-two">freedom</span>
            <span className="orbit-word word-three">online</span>
            <i className="editorial-core">EA</i>
          </div>
        </div>
        <div className="editorial-proof">
          <span>01</span><p>Короткая анкета</p><span>02</span><p>Ответ в Telegram</p>
        </div>
        <div className="mini-form editorial-form" id="editorial-form">
          <p>Заявка займет меньше минуты</p>
          <div className="form-line">Имя <span>→</span></div>
          <div className="form-line">Возраст <span>→</span></div>
          <button type="button">Продолжить</button>
        </div>
      </div>
    </div>
  );
}

function GlassPhone() {
  return (
    <div className="phone concept-glass">
      <div className="phone-screen">
        <div className="glass-aurora aurora-one" />
        <div className="glass-aurora aurora-two" />
        <header className="concept-nav"><Brand light /><span className="glass-pill">RU</span></header>
        <div className="glass-hero">
          <div className="glass-live"><i /> ПРИЁМ ЗАЯВОК ОТКРЫТ</div>
          <h2>Твой контент<br />может стать<br /><span>работой.</span></h2>
          <p className="concept-copy">Узнай, какой формат онлайн-сотрудничества подходит именно тебе.</p>
          <a className="glass-cta" href="#glass-form">Узнать подробнее <span>→</span></a>
          <div className="glass-stack" aria-hidden="true">
            <div className="glass-card glass-card-back"><span>03</span><b>Telegram</b></div>
            <div className="glass-card glass-card-middle"><span>02</span><b>Знакомство</b></div>
            <div className="glass-card glass-card-front"><span>01</span><b>Твоя заявка</b><i>60 секунд</i></div>
          </div>
        </div>
        <div className="mini-form glass-form" id="glass-form">
          <p>Первый шаг</p>
          <div className="glass-field">Как тебя зовут?</div>
          <div className="glass-field">Есть ли опыт?</div>
          <button type="button">Оставить заявку</button>
        </div>
      </div>
    </div>
  );
}

function DigitalPhone() {
  return (
    <div className="phone concept-digital">
      <div className="phone-screen">
        <header className="concept-nav"><Brand /><span className="digital-index">№ 03</span></header>
        <div className="digital-ticker" aria-hidden="true"><span>EUROPE AGENCY — CONTENT — ONLINE — EUROPE AGENCY — CONTENT — ONLINE —</span></div>
        <div className="digital-hero">
          <p className="digital-label">ТВОЙ НОВЫЙ ФОРМАТ</p>
          <h2>Зарабатывай<br />на создании<br /><span>контента</span></h2>
          <div className="digital-sticker sticker-a">online</div>
          <div className="digital-sticker sticker-b">new<br />way</div>
          <p className="concept-copy">Заполни короткую анкету. Все детали расскажет менеджер в Telegram.</p>
          <a className="digital-cta" href="#digital-form">Оставить заявку <b>↘</b></a>
        </div>
        <div className="digital-benefits">
          <div><b>01</b><span>Без сложной анкеты</span></div>
          <div><b>02</b><span>Можно без опыта</span></div>
          <div><b>03</b><span>Ответ в Telegram</span></div>
        </div>
        <div className="mini-form digital-form" id="digital-form">
          <p>Расскажи о себе</p>
          <div className="digital-field"><span>01</span> Имя</div>
          <div className="digital-field"><span>02</span> Telegram</div>
          <button type="button">Поехали →</button>
        </div>
      </div>
    </div>
  );
}

export default function ConceptGallery() {
  const [selected, setSelected] = useState<ConceptId | null>(null);

  return (
    <main className="concepts-page">
      <header className="gallery-head">
        <div>
          <p className="gallery-kicker">EUROPE AGENCY · DESIGN LAB</p>
          <h1>Три різні напрями.<br /><span>Одна ціль — заявка.</span></h1>
        </div>
        <p className="gallery-intro">Це живі mobile-first начерки. Натисни «Обрати», щоб зафіксувати напрям, який будемо перетворювати на повний ленд.</p>
      </header>

      <nav className="concept-jumps" aria-label="Концепти">
        {concepts.map((concept) => <a href={`#${concept.id}`} key={concept.id}>{concept.number} {concept.name}</a>)}
      </nav>

      <div className="concept-grid">
        {concepts.map((concept) => (
          <section className={`concept-column ${selected === concept.id ? 'is-selected' : ''}`} id={concept.id} key={concept.id}>
            <div className="concept-meta">
              <span>{concept.number}</span>
              <div><h2>{concept.name}</h2><p>{concept.note}</p></div>
            </div>
            {concept.id === 'editorial' && <EditorialPhone />}
            {concept.id === 'glass' && <GlassPhone />}
            {concept.id === 'digital' && <DigitalPhone />}
            <button className="select-concept" type="button" onClick={() => setSelected(concept.id)}>
              {selected === concept.id ? 'Обрано ✓' : 'Обрати цей напрям'}
            </button>
          </section>
        ))}
      </div>

      <footer className="gallery-foot">
        <p>{selected ? `Обрано: ${concepts.find((item) => item.id === selected)?.name}` : 'Переглянь усі три варіанти та обери фаворита.'}</p>
        <span>Europe Agency · 2026</span>
      </footer>
    </main>
  );
}
