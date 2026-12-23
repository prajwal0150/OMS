import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { FlowPage, PublicPageHeader } from '../../Layouts/components/publicSections';
import { usePublicDetail } from '../../hooks/usePublicData';
import { fetchDistrictPublic, submitContactMessage } from '../../services/publicService';
import { normalizeApiError } from '../../../../services/api/apiClient';
import { MAIN_ACTION } from '../../Layouts/kit/parts';

const schema = z.object({
  name: z.string().trim().min(2, 'Write your name, as you would sign a letter.'),
  email: z.string().trim().email('Write an email address with an @, like name@example.com.'),
  subject: z.string().trim().min(3, 'Write what the message is about, in a few words.'),
  message: z.string().trim().min(10, 'Write your message: at least 10 characters.'),
  /** Honeypot: hidden from people, filled in by naive bots. */
  website: z.string().max(0).optional(),
});

type FormValues = z.infer<typeof schema>;
type Field = Exclude<keyof FormValues, 'website'>;

const FIELDS: Array<{ name: Field; label: string; type?: string; autoComplete?: string; multiline?: boolean; full?: boolean }> = [
  { name: 'name', label: 'Name', autoComplete: 'name' },
  { name: 'email', label: 'Email', type: 'email', autoComplete: 'email' },
  { name: 'subject', label: 'Subject', full: true },
  { name: 'message', label: 'Message', multiline: true, full: true },
];

/**
 * The page's main action: a message to the district office (system.md,
 * Forms). Errors are checked on submit, under their own fields; the sent line
 * appears only after the API has accepted the message.
 */
export function ContactPage() {
  const { data: district } = usePublicDetail(fetchDistrictPublic);
  const [reference, setReference] = useState<string | null>(null);
  const [status, setStatus] = useState('');
  const contact = district?.contact;

  const {
    register,
    handleSubmit,
    reset,
    setFocus,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    mode: 'onSubmit',
    reValidateMode: 'onSubmit',
    defaultValues: { name: '', email: '', subject: '', message: '', website: '' },
  });

  const onValid = async (values: FormValues) => {
    setStatus('');
    const sendingTimer = window.setTimeout(() => setStatus('Sending'), 300);
    try {
      const result = await submitContactMessage({ ...values, phone: '' });
      window.clearTimeout(sendingTimer);
      setReference(result.reference);
      setStatus('');
      reset();
    } catch (caught) {
      window.clearTimeout(sendingTimer);
      // A failure keeps everything typed.
      setStatus(`The message was not sent: ${normalizeApiError(caught).message}`);
    }
  };

  const onInvalid = (found: Partial<Record<keyof FormValues, unknown>>) => {
    const failed = FIELDS.filter((field) => field.name in found);
    setStatus(failed.length === 1 ? '1 field needs a change.' : `${failed.length} fields need a change.`);
    if (failed[0]) setFocus(failed[0].name);
  };

  return (
    <FlowPage>
      <PublicPageHeader
        title="Write to the Sunsari district office"
        description="Questions about joining a community, an event or a notice go to the district administrators through this form."
      />

      <section className="flow__block grid" aria-label="Message form and contact details">
        <div className="span-6">
          {reference ? (
            <div className="stack-4" role="status">
              <h2 className="t-card">Your message is sent.</h2>
              <p>
                Your reference is <strong>{reference}</strong>. Quote it if you write to the district office again.
              </p>
              <div className="btn-row">
                <button type="button" className="btn btn--secondary" onClick={() => setReference(null)}>
                  Write another message
                </button>
              </div>
            </div>
          ) : (
            <form className="form" onSubmit={handleSubmit(onValid, onInvalid)} noValidate>
              {FIELDS.map((field) => {
                const id = `contact-${field.name}`;
                const error = errors[field.name]?.message;
                const describedBy = error ? `${id}-err` : undefined;
                return (
                  <div className={field.full ? 'field field--full' : 'field'} key={field.name}>
                    <label htmlFor={id}>{field.label}</label>
                    {field.multiline ? (
                      <textarea id={id} rows={6} aria-invalid={error ? true : undefined} aria-describedby={describedBy} {...register(field.name)} />
                    ) : (
                      <input
                        id={id}
                        type={field.type ?? 'text'}
                        autoComplete={field.autoComplete ?? 'off'}
                        aria-invalid={error ? true : undefined}
                        aria-describedby={describedBy}
                        {...register(field.name)}
                      />
                    )}
                    {error && (
                      <p className="field__error" id={`${id}-err`}>
                        {error}
                      </p>
                    )}
                  </div>
                );
              })}
              {/* Honeypot: not displayed, so people never see or reach it; naive bots fill it from the markup. */}
              <div hidden>
                <label htmlFor="contact-website">Website</label>
                <input id="contact-website" type="text" tabIndex={-1} autoComplete="off" {...register('website')} />
              </div>
              <div className="btn-row">
                <button className="btn btn--primary" type="submit" disabled={isSubmitting}>
                  {MAIN_ACTION.label}
                </button>
              </div>
              <p className="form__status" role="status">
                {status}
              </p>
            </form>
          )}
        </div>

        <aside className="span-5 start-8 stack-4" aria-label="Contact details">
          <h2 className="t-card">District office</h2>
          <dl className="flow__facts" style={{ gridTemplateColumns: '1fr' }}>
            {(contact?.address || district) && (
              <div>
                <dt>Where</dt>
                <dd>{contact?.address || [district?.name, district?.province].filter(Boolean).join(', ')}</dd>
              </div>
            )}
            {contact?.phone && (
              <div>
                <dt>Phone</dt>
                <dd>
                  <a className="link" href={`tel:${contact.phone.replace(/[^\d+]/g, '')}`}>
                    {contact.phone}
                  </a>
                </dd>
              </div>
            )}
            {contact?.email && (
              <div>
                <dt>Email</dt>
                <dd>
                  <a className="link" href={`mailto:${contact.email}`}>
                    Email the district office
                  </a>
                </dd>
              </div>
            )}
          </dl>
        </aside>
      </section>
    </FlowPage>
  );
}

export default ContactPage;
