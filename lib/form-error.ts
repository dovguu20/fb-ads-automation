export type LeadFieldName = 'name' | 'age' | 'experience' | 'telegram' | 'privacyConsent';

export type LeadFormError = {
  field?: LeadFieldName;
  message: string;
};

const errors: Record<string, LeadFormError> = {
  invalid_name: { field: 'name', message: 'Имя: введи минимум 2 символа.' },
  invalid_age: { field: 'age', message: 'Возраст: укажи целое число от 18 лет.' },
  adult_confirmation_required: { field: 'age', message: 'Возраст: заявки принимаются только от 18 лет.' },
  invalid_experience: { field: 'experience', message: 'Опыт: выбери один из предложенных вариантов.' },
  invalid_telegram: { field: 'telegram', message: 'Telegram: введи username, например @anna. Не номер телефона.' },
  invalid_instagram: { message: 'Instagram указан неверно. Удали ссылку и оставь только username.' },
  privacy_consent_required: { field: 'privacyConsent', message: 'Чтобы отправить заявку, подтверди обработку данных.' },
  unsupported_country: { message: 'Эта страна пока не поддерживается. Открой ссылку из объявления ещё раз.' },
  rate_limited: { message: 'Слишком много попыток. Подожди 10 минут и попробуй ещё раз.' },
  spam_detected: { message: 'Не удалось отправить заявку. Обнови страницу и попробуй ещё раз.' },
  invalid_json: { message: 'Не удалось прочитать заявку. Обнови страницу и попробуй ещё раз.' },
  payload_too_large: { message: 'Заявка слишком большая. Сократи текст и попробуй ещё раз.' },
  service_unavailable: { message: 'Сервис временно недоступен. Попробуй отправить заявку через несколько минут.' },
};

export function getLeadFormError(code?: string): LeadFormError {
  return (code && errors[code]) || { message: 'Не удалось отправить заявку. Проверь соединение и попробуй ещё раз.' };
}

export function focusLeadFormError(form: HTMLFormElement, error: LeadFormError) {
  if (!error.field) return;
  const control = form.elements.namedItem(error.field);
  if (control instanceof HTMLElement) control.focus();
}
