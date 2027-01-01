import { createContext, useContext, useState } from 'react';
import { translations } from '../i18n/translations';

const LanguageContext = createContext();

export function LanguageProvider({ children }) {
  const [lang, setLang] = useState(() => localStorage.getItem('hms_lang') || 'km');

  const switchLang = (next) => {
    setLang(next);
    localStorage.setItem('hms_lang', next);
    document.documentElement.lang = next;
  };

  const toggleLang = () => switchLang(lang === 'km' ? 'en' : 'km');
  const t = translations[lang] || translations.km;

  return (
    <LanguageContext.Provider value={{ lang, setLang: switchLang, toggleLang, t }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  return useContext(LanguageContext);
}
