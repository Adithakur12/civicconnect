import { createContext, useContext, useEffect, useState } from 'react';
import { LOCALES, translate } from '@/i18n/translations';

const LanguageContext = createContext(null);

export function LanguageProvider({ children }) {
  const [lang, setLang] = useState(() => localStorage.getItem('cc_lang') || 'en');

  useEffect(() => {
    localStorage.setItem('cc_lang', lang);
    document.documentElement.lang = lang;
  }, [lang]);

  const t = (key) => translate(lang, key);

  return (
    <LanguageContext.Provider value={{ lang, setLang, t, locales: LOCALES }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  return useContext(LanguageContext);
}
