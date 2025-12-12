/**
 * Утилиты для работы с названиями классов объектов
 */

// Сопоставление английских названий классов с русскими названиями
export const CLASS_RUSSIAN_NAMES = {
  'vibration_damper': 'Виброгаситель',
  'bad_insulator': 'Неисправный изолятор',
  'traverse': 'Траверса',
  'damaged_insulator': 'Поврежденный изолятор',
  'festoon_insulator': 'Гирляндный изолятор',
  'festoon_insulators': 'Гирляндный изолятор',
  'polymer_insulator': 'Полимерный изолятор',
  'polymer_insulators': 'Полимерный изолятор',
  'nest': 'Гнездо',
  'safety_sign+': 'Знак безопасности'
};

// Обратное сопоставление для получения английского названия из русского
export const RUSSIAN_TO_ENGLISH_NAMES = Object.keys(CLASS_RUSSIAN_NAMES).reduce((acc, key) => {
  acc[CLASS_RUSSIAN_NAMES[key]] = key;
  return acc;
}, {});

/**
 * Переводит название класса на русский язык
 * @param {string} className - Название класса на английском
 * @returns {string} - Название класса на русском
 */
export const translateClassName = (className) => {
  return CLASS_RUSSIAN_NAMES[className] || className;
};

/**
 * Получает английское название класса из русского
 * @param {string} russianClassName - Название класса на русском
 * @returns {string} - Название класса на английском
 */
export const getEnglishClassName = (russianClassName) => {
  return RUSSIAN_TO_ENGLISH_NAMES[russianClassName] || russianClassName;
};