import { useEffect, useMemo, useState } from "react";
import { fullDate, monthTitle, todayIso, weekdayIndex } from "../dates";
import type { L10n } from "../l10n";
import { teamColor, withAlpha } from "../teams";
import type { Team } from "../types";
import { Crest } from "./Crest";

interface PickerProps {
  teams: Team[];
  selectedTeamId: number | null;
  l10n: L10n;
  onPick: (team: Team) => void;
  onClose: () => void;
}

export function FavoriteTeamPicker({ teams, selectedTeamId, l10n, onPick, onClose }: PickerProps) {
  return (
    <div className="overlay" onClick={onClose} role="presentation">
      <div className="sheet" onClick={(event) => event.stopPropagation()} role="dialog" aria-modal="true" aria-label={l10n.favoriteTeam}>
        <div className="sheet-handle" />
        <div className="sheet-head">
          <h2>{l10n.favoriteTeam}</h2>
          <button className="close-btn" onClick={onClose} aria-label={l10n.close}>
            ×
          </button>
        </div>
        <div className="sheet-body">
          {teams.map((team) => {
            const selected = selectedTeamId === team.id;
            const color = teamColor(team.id, team.primaryColor);
            return (
              <button
                key={team.id}
                className={`picker-row${selected ? " selected" : ""}`}
                style={
                  selected
                    ? { background: withAlpha(color, 0.16), borderColor: withAlpha(color, 0.85) }
                    : undefined
                }
                onClick={() => onPick(team)}
              >
                <Crest teamId={team.id} name={team.name} size={42} />
                <span>
                  <strong style={{ display: "block" }}>{team.name}</strong>
                  <span className="muted">{team.locationName ?? ""}</span>
                </span>
                {selected ? (
                  <span className="check" style={{ color }}>
                    ✓
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

interface CalendarProps {
  selectedDate: string;
  l10n: L10n;
  onSelect: (date: string) => void;
  onClose: () => void;
}

export function CalendarSheet({ selectedDate, l10n, onSelect, onClose }: CalendarProps) {
  const today = todayIso();
  const initial = selectedDate.slice(0, 7);
  const [cursor, setCursor] = useState(initial);
  const [year, month] = cursor.split("-").map(Number);
  const monthIndex = month - 1;

  const cells = useMemo(() => {
    const first = `${year}-${String(month).padStart(2, "0")}-01`;
    const startPad = weekdayIndex(first);
    const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
    const items: Array<{ iso?: string; label: string }> = [];
    for (let i = 0; i < startPad; i += 1) items.push({ label: "" });
    for (let day = 1; day <= daysInMonth; day += 1) {
      const iso = `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
      items.push({ iso, label: String(day) });
    }
    return items;
  }, [year, month]);

  const weekdays = l10n.language === "es" ? ["D", "L", "M", "M", "J", "V", "S"] : ["S", "M", "T", "W", "T", "F", "S"];

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className="overlay" onClick={onClose} role="presentation">
      <div className="sheet" onClick={(event) => event.stopPropagation()} role="dialog" aria-modal="true" aria-label={l10n.calendar}>
        <div className="sheet-handle" />
        <div className="sheet-head">
          <button className="close-btn" onClick={() => setCursor(shiftMonth(cursor, -1))} aria-label="Previous month">
            ‹
          </button>
          <h2>{monthTitle(year, monthIndex, l10n.language)}</h2>
          <button className="close-btn" onClick={() => setCursor(shiftMonth(cursor, 1))} aria-label="Next month">
            ›
          </button>
        </div>
        <div className="sheet-body">
          <div className="calendar-grid">
            {weekdays.map((day, index) => (
              <span key={`${day}-${index}`} className="muted-day">
                {day}
              </span>
            ))}
            {cells.map((cell, index) =>
              cell.iso ? (
                <button
                  key={cell.iso}
                  className={`${cell.iso === selectedDate ? "selected" : ""} ${cell.iso === today ? "today" : ""}`}
                  aria-label={fullDate(cell.iso, l10n.language)}
                  onClick={() => {
                    onSelect(cell.iso!);
                    onClose();
                  }}
                >
                  {cell.label}
                </button>
              ) : (
                <span key={`empty-${index}`} />
              ),
            )}
          </div>
          <button
            className="cta"
            onClick={() => {
              onSelect(today);
              onClose();
            }}
          >
            {l10n.jumpToToday}
          </button>
          <button className="close-btn" style={{ margin: "0 auto" }} onClick={onClose} aria-label={l10n.close}>
            ×
          </button>
        </div>
      </div>
    </div>
  );
}

function shiftMonth(cursor: string, delta: number): string {
  const [year, month] = cursor.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1 + delta, 1));
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`;
}

export function DateStrip({
  dates,
  selectedDate,
  l10n,
  onSelect,
  onOpenCalendar,
}: {
  dates: string[];
  selectedDate: string;
  l10n: L10n;
  onSelect: (date: string) => void;
  onOpenCalendar: () => void;
}) {
  const today = todayIso();
  return (
    <div className="date-strip-row">
      <div className="date-strip" id="date-strip">
        {dates.map((date) => {
          const selected = date === selectedDate;
          const isToday = date === today;
          return (
            <button
              key={date}
              id={`date-${date}`}
              className={`date-pill${selected ? " selected" : ""}${isToday ? " today" : ""}`}
              onClick={() => onSelect(date)}
              aria-label={`${isToday ? l10n.todayAccessibility(fullDate(date, l10n.language)) : fullDate(date, l10n.language)}${selected ? `, ${l10n.selected}` : ""}`}
            >
              <span className="dow">{isToday ? l10n.today : l10n.weekdayAbbreviation(date)}</span>
              <span className="dom">{Number(date.slice(8))}</span>
              <span className="dot" />
            </button>
          );
        })}
      </div>
      {selectedDate !== today ? (
        <button className="today-btn" onClick={() => onSelect(today)} aria-label={l10n.jumpToToday}>
          {l10n.todayShort}
        </button>
      ) : null}
      <button className="icon-btn" onClick={onOpenCalendar} aria-label={l10n.pickADate}>
        📅
      </button>
    </div>
  );
}

