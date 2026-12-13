import React from 'react';
import ReactDOM from 'react-dom/client';

import { applyDocumentLanguage, t } from '../../src/core/i18n';
import { GeminiGuideApp } from '../../src/onboarding/GeminiGuideApp';
// Same look as the welcome page.
import '../onboarding/style.css';

document.title = t('geminiGuidePageTitle');
applyDocumentLanguage(document);

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <GeminiGuideApp />
  </React.StrictMode>,
);
