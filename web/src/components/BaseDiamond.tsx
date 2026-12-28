import type { L10n } from "../l10n";

interface BaseDiamondProps {
  onFirst: boolean;
  onSecond: boolean;
  onThird: boolean;
  outs?: number | null;
  l10n: L10n;
}

export function BaseDiamond({ onFirst, onSecond, onThird, outs, l10n }: BaseDiamondProps) {
  const bases: string[] = [];
  if (onFirst) bases.push(l10n.firstBase);
  if (onSecond) bases.push(l10n.secondBase);
  if (onThird) bases.push(l10n.thirdBase);
  const runners = bases.length === 0 ? l10n.basesEmpty : l10n.runnersOn(bases);
  const label = outs == null ? runners : `${runners}, ${l10n.outsCount(outs)}`;

  return (
    <div className="diamond" aria-label={label}>
      <div className="diamond-grid">
        <span className={`base second${onSecond ? " on" : ""}`} />
        <span className={`base third${onThird ? " on" : ""}`} />
        <span className={`base first${onFirst ? " on" : ""}`} />
      </div>
      {outs != null ? (
        <div className="outs">
          {[0, 1, 2].map((index) => (
            <i key={index} className={index < outs ? "on" : ""} />
          ))}
        </div>
      ) : null}
    </div>
  );
}
