import React from 'react';
import ReactDOM from 'react-dom/client';

import { applyDocumentLanguage, t } from '../../src/core/i18n';
import { WelcomeApp } from '../../src/onboarding/WelcomeApp';
import './style.css';

// The welcome page (GLOSSARY.md). The file keeps its onboarding.html name so
// links to it keep working.
document.title = t('welcomePageTitle');
applyDocumentLanguage(document);

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <WelcomeApp />
  </React.StrictMode>,
);
