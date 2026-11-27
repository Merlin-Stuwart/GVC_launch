// Realistic 3D Velvet Stage Curtain with Accordion Pleat Gathering,
// Curved Theatre Drape Sway, Golden Braided Trim, Top Pelmet Valance,
// AND the Launch Name embroidered directly onto both halves so it parts
// realistically WITH the velvet cloth!

const FOLD_COUNT = 7;

function CurtainBannerContent({ websiteUrl }) {
  return (
    <div className="name-reveal-stage curtain-embroidered">
      <div className="name-reveal-eyebrow">✦ Official Website Launch ✦</div>
      <h1 className="name-reveal-title">Grace Victory Church</h1>
      <div className="name-reveal-domain">{websiteUrl}</div>
      <p className="name-reveal-cue">Unveiling Our New Website...</p>
    </div>
  );
}

export function StageCurtain({ opening, websiteUrl }) {
  const folds = Array.from({ length: FOLD_COUNT }, (_, i) => i);

  return (
    <div
      className={`cinema-curtain-layer ${opening ? 'opening' : 'closed'}`}
      aria-hidden="true"
    >
      {/* Top Royal Stage Pelmet / Valance */}
      <div className="curtain-valance">
        <div className="curtain-valance-trim" />
      </div>

      {/* Left Velvet Curtain Panel (carries left half of the embroidered launch banner) */}
      <div className="velvet-panel left">
        <div className="velvet-folds">
          {folds.map((idx) => (
            <div
              key={`left-fold-${idx}`}
              className="velvet-fold"
              style={{ '--fold-index': idx }}
            />
          ))}
        </div>
        <div className="curtain-imprint left">
          <CurtainBannerContent websiteUrl={websiteUrl} />
        </div>
        <div className="velvet-gold-trim left" />
      </div>

      {/* Right Velvet Curtain Panel (carries right half of the embroidered launch banner) */}
      <div className="velvet-panel right">
        <div className="velvet-folds">
          {folds.map((idx) => (
            <div
              key={`right-fold-${idx}`}
              className="velvet-fold"
              style={{ '--fold-index': idx }}
            />
          ))}
        </div>
        <div className="curtain-imprint right">
          <CurtainBannerContent websiteUrl={websiteUrl} />
        </div>
        <div className="velvet-gold-trim right" />
      </div>

      {opening && <div className="curtain-center-beam" />}
    </div>
  );
}
