import { useStore } from '../project/store';
import { getStyle } from '../styles';

export function StyleCard() {
  const styleId = useStore((s) => s.project.styleId);
  const style = getStyle(styleId);
  return (
    <section className="panel style-card">
      <h2>
        {style.name} recipe <span className="muted small">· {style.family}</span>
      </h2>
      <p className="tagline">{style.tagline}</p>
      <dl className="recipe">
        {style.recipe.map((r) => (
          <div key={r.label}>
            <dt>{r.label}</dt>
            <dd>
              {r.what}
              <details>
                <summary>Why?</summary>
                {r.why}
              </details>
            </dd>
          </div>
        ))}
      </dl>
      {style.listenFor.length > 0 && (
        <>
          <h3>Listening homework</h3>
          <ul className="listen">
            {style.listenFor.map((l) => (
              <li key={l}>{l}</li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
