import { useStore } from '../state/store';
import { Field } from './kit';
import { contrast } from '../domain/brand';

const SWATCHES = ['#2F5D8A', '#7A3E5C', '#8A4B1F', '#1F6B5C', '#4A4A8A', '#D9A441'];

/** Edits the one practice brand in the store. Used on the landing page and in the app. */
export function BrandFields({ withDomain = false }: { withDomain?: boolean }) {
  const { state, actions } = useStore();
  const b = state.brand;
  const lowContrast = contrast(b.colour, '#FFFFFF') < 3 && contrast(b.colour, '#153E35') < 3;
  return (
    <div className="brand-fields">
      <Field label="Practice name">
        {({ id }) => <input id={id} type="text" value={b.name} maxLength={40} onChange={(e) => actions.setBrand({ name: e.target.value })} />}
      </Field>
      <div className="field-row">
        <Field label="Initials">
          {({ id }) => <input id={id} type="text" value={b.initials} maxLength={3} onChange={(e) => actions.setBrand({ initials: e.target.value })} />}
        </Field>
        <Field label="Brand colour">
          {({ id }) => (
            <div className="colour-row">
              <input id={id} type="color" value={b.colour} onChange={(e) => actions.setBrand({ colour: e.target.value })} />
              <span className="mono">{b.colour}</span>
            </div>
          )}
        </Field>
      </div>
      <div className="swatches" role="group" aria-label="Example colours">
        {SWATCHES.map((c) => (
          <button key={c} type="button" className="swatch" style={{ background: c }} aria-label={`Use colour ${c}`}
            aria-pressed={b.colour === c} onClick={() => actions.setBrand({ colour: c })} />
        ))}
      </div>
      {lowContrast && <p className="field-hint">This colour is hard to read against text. Try a darker or lighter shade.</p>}
      {withDomain && (
        <Field label="Example portal address" hint="Shown in previews only. No domain is connected in the demo.">
          {({ id, describedBy }) => (
            <input id={id} type="text" inputMode="url" autoCapitalize="none" spellCheck={false} value={b.domain} aria-describedby={describedBy}
              onChange={(e) => actions.setBrand({ domain: e.target.value })} />
          )}
        </Field>
      )}
    </div>
  );
}
