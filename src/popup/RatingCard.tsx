import { useEffect, useState } from 'react';

import {
  FEEDBACK_ISSUES,
  MAX_FEEDBACK_LENGTH,
  validateFeedback,
  type FeedbackIssue,
  type FeedbackError,
} from '../core/feedback';
import { t, type MessageKey } from '../core/i18n';
import { STORE_REVIEWS_URL } from '../core/links';

// How long a thank-you stays up before the card folds away.
export const THANKS_MS = 2000;

// The rating prompt (GLOSSARY.md). It holds no stars of its own: a store
// rating can only be left on the store page, so asking for stars here too
// would make the viewer rate twice. It offers the store, or a feedback form.
type Phase = 'ask' | 'form' | 'sending' | 'sent';

const ERROR_KEYS: Record<FeedbackError | 'failed', MessageKey> = {
  messageMissing: 'feedbackMessageMissing',
  messageTooLong: 'feedbackMessageTooLong',
  failed: 'feedbackFailed',
};

const ISSUE_KEYS: Record<FeedbackIssue, MessageKey> = {
  inaccurate: 'feedbackIssueInaccurate',
  delay: 'feedbackIssueDelay',
  ui: 'feedbackIssueUi',
  other: 'feedbackIssueOther',
};

export interface RatingCardProps {
  /** "Later", ×, or a feedback form closed unsent: ask again at a later tab. */
  onLater(): void;
  /** "Don't ask again". */
  onNever(): void;
  /** The store's review page was opened. The prompt is done. */
  onStoreRating(): void;
  /** Send feedback. Rejects when the request fails. */
  onSendFeedback(issue: FeedbackIssue, message: string): Promise<void>;
  /** The card has finished thanking the user and can go. */
  onClose(): void;
}

export function RatingCard(props: RatingCardProps) {
  const [phase, setPhase] = useState<Phase>('ask');
  const [issue, setIssue] = useState<FeedbackIssue>();
  const [message, setMessage] = useState('');
  const [error, setError] = useState<FeedbackError | 'failed'>();

  const { onClose } = props;
  useEffect(() => {
    if (phase !== 'sent') return;
    const timer = setTimeout(onClose, THANKS_MS);
    return () => clearTimeout(timer);
  }, [phase, onClose]);

  const submit = async () => {
    if (!issue) return;
    const invalid = issue === 'other' ? validateFeedback(message) : undefined;
    if (invalid) {
      setError(invalid);
      return;
    }
    setError(undefined);
    setPhase('sending');
    try {
      await props.onSendFeedback(issue, issue === 'other' ? message : '');
      setPhase('sent');
    } catch {
      setError('failed');
      setPhase('form');
    }
  };

  const errorText = error
    ? error === 'messageTooLong'
      ? t(ERROR_KEYS[error], String(MAX_FEEDBACK_LENGTH))
      : t(ERROR_KEYS[error])
    : undefined;

  return (
    <section className="rating-card" aria-labelledby="rating-heading">
      <div className="rating-header">
        <h2 id="rating-heading">{t('ratingTitle', t('extName'))}</h2>
        {(phase === 'ask' || phase === 'form') && (
          <button aria-label={t('closeLabel')} className="rating-close" type="button" onClick={props.onLater}>
            ×
          </button>
        )}
      </div>

      {phase === 'sent' && <p className="rating-thanks" role="status">{t('feedbackThanks')}</p>}

      {phase === 'ask' && (
        <>
          <p className="rating-note">{t('ratingAsk')}</p>
          <div className="rating-choices">
            <a
              className="secret-submit rating-store"
              href={STORE_REVIEWS_URL}
              rel="noreferrer"
              target="_blank"
              onClick={props.onStoreRating}
            >
              {t('storeRatingLink')}
            </a>
            <button className="secondary rating-report" type="button" onClick={() => setPhase('form')}>
              {t('ratingReport')}
            </button>
          </div>
          <div className="rating-actions">
            <button className="rating-link" type="button" onClick={props.onLater}>
              {t('ratingLater')}
            </button>
            <button className="rating-link" type="button" onClick={props.onNever}>
              {t('ratingNever')}
            </button>
          </div>
        </>
      )}

      {(phase === 'form' || phase === 'sending') && (
        <form
          className="rating-form"
          noValidate
          onSubmit={(event) => {
            event.preventDefault();
            void submit();
          }}
        >
          <label htmlFor="feedback-issue">{t('feedbackIssueLabel')}</label>
          <select
            disabled={phase === 'sending'}
            id="feedback-issue"
            value={issue ?? ''}
            onChange={(event) => {
              setIssue((event.target.value || undefined) as FeedbackIssue | undefined);
              setError(undefined);
            }}
          >
            <option value="">{t('feedbackIssueNone')}</option>
            {FEEDBACK_ISSUES.map((value) => (
              <option key={value} value={value}>
                {t(ISSUE_KEYS[value])}
              </option>
            ))}
          </select>
          {issue === 'other' && (
            <>
              <label htmlFor="feedback-message">{t('feedbackPrompt')}</label>
              <textarea
                autoFocus
                id="feedback-message"
                maxLength={MAX_FEEDBACK_LENGTH}
                readOnly={phase === 'sending'}
                rows={4}
                value={message}
                onChange={(event) => {
                  setMessage(event.target.value);
                  setError(undefined);
                }}
              />
            </>
          )}
          {errorText && (
            <p className="rating-error" role="alert">
              {errorText}
            </p>
          )}
          <button
            className="secret-submit rating-submit"
            disabled={phase === 'sending' || !issue}
            type="submit"
          >
            {t(phase === 'sending' ? 'feedbackSending' : error === 'failed' ? 'feedbackRetry' : 'feedbackSubmit')}
          </button>
          <p className="rating-note">{t('feedbackPrivacyNote')}</p>
        </form>
      )}
    </section>
  );
}
