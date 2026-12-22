/** Nomor HP sungguhan tidak pernah sependek ini; isian seperti "", "0" atau "-" di database bukan nomor. */
const MIN_PHONE_DIGITS = 8;

/**
 * Syarat pencarian pelanggan saat login.
 *
 * Teks tanpa angka dulu dibersihkan menjadi "" lalu dicari sebagai nomor HP, sehingga mengetik "abc" cocok dengan
 * pelanggan yang nomornya kosong dan, bila OTP mati, membuka akunnya. Karena itu nomor HP hanya dicari bila yang
 * diketik punya cukup angka, dan ID pelanggan hanya bila tidak kosong. Hasil bisa berupa daftar kosong: Prisma
 * menjawab `OR: []` dengan tidak ada baris.
 */
export function customerLoginConditions(
  typed: string,
  cleanPhone: string,
  options: { customerId?: boolean } = {},
): Array<{ phone: string } | { customerId: string }> {
  const conditions: Array<{ phone: string } | { customerId: string }> = [];
  if (typed.replace(/[^0-9]/g, '').length >= MIN_PHONE_DIGITS) {
    conditions.push(
      { phone: typed },
      { phone: cleanPhone },
      { phone: '0' + cleanPhone.substring(2) }, // format 08xxx
    );
  }
  if (options.customerId && typed.trim()) conditions.push({ customerId: typed });
  return conditions;
}
