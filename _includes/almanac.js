/* What's up on the walls today. This is in the page itself so that it's settled before anything's drawn. Nobody has to look
   after it: it works out the holidays that move, and it knows the ones that go by the moon until 2035 (Diwali) and 2050.
   What goes up is in assets/js/season.js. */
function almanac(now = new Date()) {
  const y = now.getFullYear();
  const day = (month, date, year = y) => Date.UTC(year, month - 1, date) / 864e5; // days, counted from a Thursday in 1970
  const today = day(now.getMonth() + 1, now.getDate());

  // a line of dates like 206, for February 6, one for each year since `first`
  const line = (first, dates, year = y) => {
    const date = +dates.split(" ")[year - first];
    return day(Math.floor(date / 100), date % 100, year); // or not a number at all, and no day's equal to that
  };
  const lunar = line(
    2027,
    "206 126 213 203 123 211 131 219 208 128 215 204 124 212 201 122 210 130 217 206 126 214 202 123",
  );
  const diwali = line(2026, "1108 1029 1017 1105 1026 1114 1102 1022 1110 1030");
  const hanukkah = (year) =>
    line(
      2026,
      "1204 1224 1212 1201 1220 1209 1127 1216 1206 1225 1213 1202 1221 1211 1129 1217 1207 1226 1214 1203 1223 1212 1129 1219 1209",
      year,
    );
  // Gauss's rule, which is good until 2099
  const a = (19 * (y % 19) + 24) % 30;
  const b = (2 * (y % 4) + 4 * (y % 7) + 6 * a + 5) % 7;
  const easter = day(3, 22) + a + b - (b === 6 && (a === 29 || (a === 28 && y % 19 > 10)) ? 7 : 0);
  const november = day(11, 1);
  const thanksgiving = november + ((7 - (november % 7)) % 7) + 21; // the fourth Thursday

  const up = [
    // the day itself comes first
    ["easter", easter],
    ["valentine", day(2, 14)],
    ["pi", day(3, 14)],
    ["fools", day(4, 1)],
    ["quantum", day(4, 14)], // 4.14, as in Planck's constant
    ["earth", day(4, 22)],
    ["helium", day(8, 18)], // seen in the sun, in 1868
    ["mole", day(10, 23)], // 10²³
    ["diwali", diwali],
    // and then the days around it
    ["newyear", day(1, 1), day(1, 3)],
    ["newyear", day(12, 31)],
    ["lunar", lunar - 1, lunar + 5],
    ["valentine", day(2, 8), day(2, 13)],
    ["patrick", day(3, 15), day(3, 17)],
    ["easter", easter - 7, easter + 1],
    ["fourth", day(7, 1), day(7, 5)],
    ["halloween", day(10, 24), day(10, 31)],
    ["diwali", diwali - 1, diwali + 1],
    ["thanksgiving", thanksgiving - 6, thanksgiving + 2],
    ["christmas", thanksgiving + 3, day(12, 30)],
  ];
  const season = up.find(([, from, to = from]) => today >= from && today <= to)?.[0] ?? "";

  // eight evenings, which begin before midnight and aren't over until you've gone to bed
  const [hour, late] = [now.getHours(), now.getHours() < 5];
  const evening = [y, y - 1].map((year) => today - late - hanukkah(year) + 1).find((n) => n > 0 && n < 9);
  const candles = evening && (late || hour > 16 ? evening : 0); // undefined, if it isn't Hanukkah
  return { season, candles };
}
