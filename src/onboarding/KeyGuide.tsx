import { t, type MessageKey } from '../core/i18n';

// The layout both key guides share (GLOSSARY.md: welcome page, Gemini key
// guide): a header with the service's link, numbered steps with screenshots,
// and notes on keeping the key safe and what it costs.

export type GuideStep = {
  body: MessageKey;
  image?: string;
  imageAlt?: MessageKey;
  title: MessageKey;
};

export interface KeyGuideProps {
  billingBody: MessageKey;
  billingTitle: MessageKey;
  eyebrow: MessageKey;
  linkLabel: MessageKey;
  linkUrl: string;
  notesLabel: MessageKey;
  securityBody: MessageKey;
  securityTitle: MessageKey;
  steps: GuideStep[];
  subtitle: MessageKey;
  title: MessageKey;
}

function ServiceLink({ label, url }: { label: MessageKey; url: string }) {
  return (
    <a className="primary-link" href={url} rel="noreferrer" target="_blank">
      {t(label)}
    </a>
  );
}

export function KeyGuide(props: KeyGuideProps) {
  return (
    <main className="onboarding">
      <header className="hero">
        <div className="brand">
          <img alt="" aria-hidden="true" className="brand-icon" src="/icon/96.png" />
          <div>
            <p className="eyebrow">{t(props.eyebrow)}</p>
            <h1>{t(props.title)}</h1>
            <p className="lede">{t(props.subtitle)}</p>
          </div>
        </div>
        <ServiceLink label={props.linkLabel} url={props.linkUrl} />
      </header>

      <ol className="steps">
        {props.steps.map((step, index) => (
          <li className="step" key={step.title}>
            <div className="step-copy">
              <span className="step-number" aria-hidden="true">{index + 1}</span>
              <h2>{t(step.title)}</h2>
              <p>{t(step.body)}</p>
            </div>
            {step.image && step.imageAlt && (
              <img alt={t(step.imageAlt)} className="screenshot" src={step.image} />
            )}
          </li>
        ))}
      </ol>

      <section className="notes" aria-label={t(props.notesLabel)}>
        <article className="note note-security">
          <h2>{t(props.securityTitle)}</h2>
          <p>{t(props.securityBody)}</p>
        </article>
        <article className="note">
          <h2>{t(props.billingTitle)}</h2>
          <p>{t(props.billingBody)}</p>
        </article>
      </section>

      <div className="footer-action">
        <ServiceLink label={props.linkLabel} url={props.linkUrl} />
      </div>
    </main>
  );
}
