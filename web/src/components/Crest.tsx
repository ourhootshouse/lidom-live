import { logoSrc } from "../teams";

interface CrestProps {
  teamId: number;
  name: string;
  size?: number;
}

export function Crest({ teamId, name, size = 36 }: CrestProps) {
  const src = logoSrc(teamId);
  return (
    <span className="crest" style={{ width: size, height: size }} title={name} aria-label={name}>
      {src ? <img src={src} alt="" /> : null}
    </span>
  );
}
