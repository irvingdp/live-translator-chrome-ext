import { KeyGuide, type GuideStep } from './KeyGuide';

// The Gemini key guide (GLOSSARY.md): the key live mode needs. Reached only
// from the popup; the welcome page covers the default mode's Groq key.
const AI_STUDIO_KEYS_URL = 'https://aistudio.google.com/api-keys';

const steps: GuideStep[] = [
  {
    body: 'geminiGuideStepSignInBody',
    title: 'geminiGuideStepSignInTitle',
  },
  {
    body: 'geminiGuideStepCreateBody',
    image: '/onboarding/ai-studio-create-button.png',
    imageAlt: 'geminiGuideCreateButtonAlt',
    title: 'geminiGuideStepCreateTitle',
  },
  {
    body: 'geminiGuideStepProjectBody',
    image: '/onboarding/ai-studio-create-dialog.png',
    imageAlt: 'geminiGuideCreateDialogAlt',
    title: 'geminiGuideStepProjectTitle',
  },
  {
    body: 'geminiGuideStepCopyBody',
    image: '/onboarding/ai-studio-copy-key.png',
    imageAlt: 'geminiGuideCopyKeyAlt',
    title: 'geminiGuideStepCopyTitle',
  },
];

export function GeminiGuideApp() {
  return (
    <KeyGuide
      billingBody="geminiGuideBillingBody"
      billingTitle="geminiGuideBillingTitle"
      eyebrow="geminiGuideEyebrow"
      linkLabel="geminiGuideOpenAiStudio"
      linkUrl={AI_STUDIO_KEYS_URL}
      notesLabel="geminiGuideNotesLabel"
      securityBody="geminiGuideSecurityBody"
      securityTitle="geminiGuideSecurityTitle"
      steps={steps}
      subtitle="geminiGuideSubtitle"
      title="geminiGuideTitle"
    />
  );
}
