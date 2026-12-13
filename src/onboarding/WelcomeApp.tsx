import { KeyGuide, type GuideStep } from './KeyGuide';

// The welcome page (GLOSSARY.md), opened once the extension is installed. The
// default mode, read-ahead, needs only a Groq key, so that is all it covers;
// live mode's Gemini key has its own guide, linked from the popup.
export const GROQ_KEYS_URL = 'https://console.groq.com/keys';

const steps: GuideStep[] = [
  {
    body: 'welcomeStepSignInBody',
    title: 'welcomeStepSignInTitle',
  },
  {
    body: 'welcomeStepCreateBody',
    image: '/onboarding/groq-create-button.png',
    imageAlt: 'welcomeCreateButtonAlt',
    title: 'welcomeStepCreateTitle',
  },
  {
    body: 'welcomeStepNameBody',
    image: '/onboarding/groq-create-dialog.png',
    imageAlt: 'welcomeCreateDialogAlt',
    title: 'welcomeStepNameTitle',
  },
  {
    body: 'welcomeStepCopyBody',
    image: '/onboarding/groq-copy-key.png',
    imageAlt: 'welcomeCopyKeyAlt',
    title: 'welcomeStepCopyTitle',
  },
];

export function WelcomeApp() {
  return (
    <KeyGuide
      billingBody="welcomeBillingBody"
      billingTitle="welcomeBillingTitle"
      eyebrow="welcomeEyebrow"
      linkLabel="welcomeOpenGroq"
      linkUrl={GROQ_KEYS_URL}
      notesLabel="welcomeNotesLabel"
      securityBody="welcomeSecurityBody"
      securityTitle="welcomeSecurityTitle"
      steps={steps}
      subtitle="welcomeSubtitle"
      title="welcomeTitle"
    />
  );
}
