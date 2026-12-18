export type LogoSeason = 'newyear' | 'valentines' | 'easter' | 'thanksgiving' | 'christmas' | 'default';

const LOGO_FILES: Record<LogoSeason, string> = {
  newyear: '/images/logos/bm-newyear.webp',
  valentines: '/images/logos/bm-valentines.webp',
  easter: '/images/logos/bm-easter.webp',
  thanksgiving: '/images/logos/bm-thanksgiving.webp',
  christmas: '/images/logos/bm-christmas.webp',
  default: '/images/logos/bm-default.webp',
};

function atMidnight(year: number, month: number, day: number): Date {
  return new Date(year, month - 1, day, 0, 0, 0, 0);
}

// Gregorian Easter Sunday (anonymous Gregorian algorithm).
function easterSunday(year: number): Date {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return atMidnight(year, month, day);
}

function thanksgivingDay(year: number): Date {
  // Fourth Thursday of November.
  const first = atMidnight(year, 11, 1);
  const firstThursday = 1 + ((4 - first.getDay() + 7) % 7);
  return atMidnight(year, 11, firstThursday + 21);
}

export function getLogoSeason(date: Date = new Date()): LogoSeason {
  const year = date.getFullYear();
  const day = atMidnight(year, date.getMonth() + 1, date.getDate());

  // New Year: December 26 to January 2.
  if ((day.getMonth() === 11 && day.getDate() >= 26) || (day.getMonth() === 0 && day.getDate() <= 2)) {
    return 'newyear';
  }
  // Valentine's Day: February 1 to February 14.
  if (day.getMonth() === 1 && day.getDate() <= 14) {
    return 'valentines';
  }
  // Easter: Good Friday to Easter Monday.
  const easter = easterSunday(year);
  const easterStart = new Date(easter);
  easterStart.setDate(easter.getDate() - 2);
  const easterEnd = new Date(easter);
  easterEnd.setDate(easter.getDate() + 1);
  if (day >= easterStart && day <= easterEnd) {
    return 'easter';
  }
  // Thanksgiving: November 15 to the Saturday after Thanksgiving.
  const thanksgiving = thanksgivingDay(year);
  const thanksgivingEnd = new Date(thanksgiving);
  thanksgivingEnd.setDate(thanksgiving.getDate() + 2);
  if (day >= atMidnight(year, 11, 15) && day <= thanksgivingEnd) {
    return 'thanksgiving';
  }
  // Christmas: December 1 to December 25.
  if (day.getMonth() === 11 && day.getDate() <= 25) {
    return 'christmas';
  }
  return 'default';
}

export function logoSrc(date: Date = new Date()): string {
  return LOGO_FILES[getLogoSeason(date)];
}

export function LogoMark({ size = 46 }: { size?: number }) {
  return (
    <img
      src={logoSrc()}
      width={size}
      height={size}
      alt=""
      aria-hidden="true"
      className="logo-mark"
      style={{ width: size, height: size }}
    />
  );
}

export default function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <span className="logo">
      <LogoMark />
      {!compact && (
        <span className="logo-text">
          BloodMoney <span className="logo-rp">RP</span>
        </span>
      )}
    </span>
  );
}
