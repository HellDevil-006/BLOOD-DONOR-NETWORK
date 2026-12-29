'use client';

import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';

export type Locale = 'en' | 'hi';

const DICTIONARY = {
  en: {
    navRequests: 'Blood Requests',
    navFindDonors: 'Find Donors',
    navInventory: 'Blood Stock',
    navCamps: 'Camps',
    navDonorDashboard: 'Donor Dashboard',
    navAdmin: 'Admin',
    btnRequestBlood: '+ Request Blood',
    btnSignIn: 'Sign In',
    btnLogout: 'Logout',
    heroBadge: 'Emergency Blood Matching Platform',
    heroTitle1: 'Right Blood Group,',
    heroTitle2: 'Right Nearby,',
    heroTitle3: 'In Minutes.',
    heroSubtitle:
      'Connecting blood donors, patients, hospitals, and blood banks in one unified network. Location-based matching alerts eligible compatible donors nearby without exposing personal phone numbers until they accept.',
    ctaRequestBlood: 'Request Blood Now',
    ctaBecomeDonor: 'Become a Donor',
    ctaSearchDonors: 'Search Nearby Donors',
    ctaBloodStock: 'Check Blood Bank Stock',
    footerText: 'Blood Donor Network · Built for fast, privacy-first emergency blood matching',
  },
  hi: {
    navRequests: 'रक्त अनुरोध',
    navFindDonors: 'डोनर खोजें',
    navInventory: 'ब्लड स्टॉक',
    navCamps: 'रक्तदान शिविर',
    navDonorDashboard: 'डोनर डैशबोर्ड',
    navAdmin: 'एडमिन',
    btnRequestBlood: '+ रक्त अनुरोध करें',
    btnSignIn: 'लॉगिन',
    btnLogout: 'लॉगआउट',
    heroBadge: 'आपातकालीन रक्त मैचिंग प्लेटफ़ॉर्म',
    heroTitle1: 'सही ब्लड ग्रुप,',
    heroTitle2: 'आपके पास,',
    heroTitle3: 'मिनटों में।',
    heroSubtitle:
      'रक्तदाताओं, मरीज़ों, अस्पतालों और ब्लड बैंकों को एक साथ जोड़ने वाला नेटवर्क। आपातकाल में नज़दीकी योग्य डोनर को तुरंत अलर्ट मिलता है, और नंबर तभी दिखता है जब डोनर स्वीकार करे।',
    ctaRequestBlood: 'अभी रक्त अनुरोध करें',
    ctaBecomeDonor: 'रक्तदाता बनें',
    ctaSearchDonors: 'नज़दीकी डोनर खोजें',
    ctaBloodStock: 'ब्लड बैंक स्टॉक देखें',
    footerText: 'Blood Donor Network · सुरक्षित और तेज़ आपातकालीन रक्तदान नेटवर्क',
  },
} as const;

export type TranslationKey = keyof typeof DICTIONARY.en;

interface I18nContextValue {
  locale: Locale;
  setLocale: (next: Locale) => void;
  t: (key: TranslationKey) => string;
}

const I18nContext = createContext<I18nContextValue | undefined>(undefined);
const LOCALE_STORAGE_KEY = 'bdn_locale';

export function I18nProvider({ children }: { children: React.ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>('en');

  useEffect(() => {
    const saved = localStorage.getItem(LOCALE_STORAGE_KEY);
    if (saved === 'en' || saved === 'hi') {
      setLocaleState(saved);
    }
  }, []);

  const setLocale = useCallback((next: Locale) => {
    setLocaleState(next);
    if (typeof window !== 'undefined') {
      localStorage.setItem(LOCALE_STORAGE_KEY, next);
    }
  }, []);

  const t = useCallback((key: TranslationKey) => DICTIONARY[locale][key], [locale]);

  return (
    <I18nContext.Provider value={{ locale, setLocale, t }}>
      {children}
    </I18nContext.Provider>
  );
}

export function useI18n(): I18nContextValue {
  const ctx = useContext(I18nContext);
  if (!ctx) {
    throw new Error('useI18n must be used inside I18nProvider');
  }
  return ctx;
}
