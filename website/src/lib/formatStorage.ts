const units = ['B', 'KiB', 'MiB', 'GiB', 'TiB', 'PiB', 'EiB'];
const size = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 2 });

export function formatStorage(bytes: string) {
  let value = Number(bytes);
  let unit = 0;
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024;
    unit += 1;
  }
  return size.format(value) + ' ' + units[unit];
}
