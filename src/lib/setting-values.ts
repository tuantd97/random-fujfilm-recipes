// Vietnamese wording for camera setting values. Film simulation names, numbers
// and product names stay as they are; only the common words are swapped.
import type { Locale } from "@/i18n/routing";

// Order matters: longer phrases before the words they contain.
const VI: [RegExp, string][] = [
  [/Auto White Priority/g, "Ưu tiên trắng tự động"],
  [/Fluorescent 3 \(Cool White\)/g, "Huỳnh quang 3 (trắng lạnh)"],
  [/Kelvin \(about 400 K above the room\)/g, "Kelvin (cao hơn đèn trong phòng khoảng 400 K)"],
  [/Daylight \(or measured to the strobe\)/g, "Ánh sáng ngày (hoặc đo theo đèn strobe)"],
  [/base where possible/g, "ưu tiên ISO gốc"],
  [/avoid Auto/g, "tránh Tự động"],
  [/Auto, base ISO (\d+)/g, "Tự động, ISO gốc $1"],
  [/(\d) up to/g, "$1, tối đa"],
  [/\(base\)/g, "(gốc)"],
  [/\(cool of tungsten\)/g, "(lạnh hơn đèn tungsten)"],
  [/\(warm ~3800K ambient\)/g, "(ấm, ánh sáng nền ~3800K)"],
  [/warm \(5500K feel\)/g, "ấm (cảm giác 5500K)"],
  [/shifted warm/g, "ngả ấm"],
  [/up to/g, "tối đa"],
  [/Auto/g, "Tự động"],
  [/Daylight/g, "Ánh sáng ngày"],
  [/Incandescent/g, "Đèn sợi đốt"],
  [/Strong/g, "Mạnh"],
  [/Weak/g, "Yếu"],
  [/Large/g, "Lớn"],
  [/Small/g, "Nhỏ"],
  [/Off/g, "Tắt"],
  [/Red/g, "Đỏ"],
  [/Blue/g, "Xanh dương"],
  [/ to /g, " đến "],
];

export function translateSettingValue(name: string, value: string, locale: Locale | string) {
  if (locale !== "vi" || name === "Film Simulation") return value;
  return VI.reduce((text, [pattern, replacement]) => text.replace(pattern, replacement), value);
}
