import { useState, type FormEvent } from 'react';
import { useStore } from '../state/store';
import { href, navigate } from '../state/router';
import { CASE_KINDS, validateNewCase, type NewCaseErrors, type NewCaseInput, type PartyInput } from '../domain/cases';
import type { ContactChannel, PartyId } from '../domain/types';
import { TIMEZONES, tzCity } from '../domain/time';
import { Field, Icon, toast } from '../ui/kit';

const EMPTY: PartyInput = { name: '', email: '', phone: '', safeChannel: 'email', timezone: 'Europe/London' };
const CHANNELS: [ContactChannel, string][] = [['email', 'Email'], ['sms', 'Text message'], ['phone', 'Phone call'], ['post', 'Letter']];

export function NewCase() {
  const { actions } = useStore();
  const [input, setInput] = useState<NewCaseInput>({ kind: CASE_KINDS[0], a: EMPTY, b: EMPTY });
  const [errors, setErrors] = useState<NewCaseErrors>({});
  const [tried, setTried] = useState(false);

  const change = (next: NewCaseInput) => {
    setInput(next);
    if (tried) setErrors(validateNewCase(next));
  };
  const setParty = (id: PartyId, patch: Partial<PartyInput>) => change({ ...input, [id]: { ...input[id], ...patch } });

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const found = validateNewCase(input);
    setErrors(found);
    setTried(true);
    if (Object.keys(found).length > 0) {
      window.setTimeout(() => document.querySelector<HTMLElement>('.new-case [aria-invalid="true"]')?.focus(), 0);
      return;
    }
    const id = actions.addCase(input);
    toast(`Case #${id} opened.`);
    navigate(`/case/${id}`);
  };

  const count = Object.keys(errors).length;
  return (
    <div className="page page-narrow">
      <a className="back-link" href={href('/app/cases')}><Icon name="back" size={16} /> Cases</a>
      <h1>New case</h1>
      <p className="muted">Fictional details only. Nothing is sent to anyone: opening a case just adds it to the demo.</p>
      <form className="new-case" onSubmit={submit} noValidate>
        {tried && count > 0 && (
          <p className="form-alert" role="alert">Check {count} field{count === 1 ? '' : 's'} below before opening the case.</p>
        )}
        <fieldset className="card">
          <legend>About the case</legend>
          <Field label="What is it about?" error={errors.kind}>
            {({ id }) => (
              <select id={id} value={input.kind} onChange={(e) => change({ ...input, kind: e.target.value })}>
                {CASE_KINDS.map((k) => <option key={k}>{k}</option>)}
              </select>
            )}
          </Field>
        </fieldset>
        {(['a', 'b'] as PartyId[]).map((id) => (
          <fieldset className="card" key={id}>
            <legend>{id === 'a' ? 'First person' : 'Second person'}</legend>
            <Field label="Full name" error={errors[`${id}.name`]}>
              {(f) => <input id={f.id} name={`${id}-name`} type="text" autoComplete="off" value={input[id].name} aria-invalid={f.invalid} aria-describedby={f.describedBy}
                onChange={(e) => setParty(id, { name: e.target.value })} />}
            </Field>
            <Field label="Email" error={errors[`${id}.email`]}>
              {(f) => <input id={f.id} name={`${id}-email`} type="email" autoComplete="off" inputMode="email" autoCapitalize="none" value={input[id].email} aria-invalid={f.invalid} aria-describedby={f.describedBy}
                onChange={(e) => setParty(id, { email: e.target.value })} />}
            </Field>
            <Field label="Phone (optional)" error={errors[`${id}.phone`]}>
              {(f) => <input id={f.id} name={`${id}-phone`} type="tel" autoComplete="off" value={input[id].phone} aria-invalid={f.invalid} aria-describedby={f.describedBy}
                onChange={(e) => setParty(id, { phone: e.target.value })} />}
            </Field>
            <div className="field-row">
              <Field label="Safe way to make contact" hint="Confirm this with the person before relying on it.">
                {(f) => (
                  <select id={f.id} name={`${id}-channel`} value={input[id].safeChannel} aria-describedby={f.describedBy} onChange={(e) => setParty(id, { safeChannel: e.target.value as ContactChannel })}>
                    {CHANNELS.map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                  </select>
                )}
              </Field>
              <Field label="Time zone">
                {(f) => (
                  <select id={f.id} name={`${id}-tz`} value={input[id].timezone} onChange={(e) => setParty(id, { timezone: e.target.value })}>
                    {TIMEZONES.map((z) => <option key={z} value={z}>{tzCity(z)}</option>)}
                  </select>
                )}
              </Field>
            </div>
          </fieldset>
        ))}
        <div className="form-actions thumb-bar">
          <a className="btn btn-ghost" href={href('/app/cases')}>Cancel</a>
          <button type="submit" className="btn btn-primary">Open case</button>
        </div>
      </form>
    </div>
  );
}
