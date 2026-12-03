import type { CashReport } from '../financeApi'

const rupiah = (amount: number): string => `Rp ${amount.toLocaleString('id-ID')}`

interface PurchasesByItemProps {
  rows: CashReport['purchasesByItem']
  itemizedAmount: number
  totalExpenses: number
}

export function PurchasesByItem({
  rows,
  itemizedAmount,
  totalExpenses,
}: PurchasesByItemProps): React.ReactElement {
  return (
    <section className="space-y-2 rounded-2xl bg-white p-4 shadow-sm">
      <h3 className="text-sm font-bold">Pembelian per Barang</h3>
      <p className="text-xs text-neutral-500">
        Tercakup rincian: {rupiah(itemizedAmount)} dari {rupiah(totalExpenses)}
      </p>
      {rows.length === 0 ? (
        <p className="text-xs text-neutral-500">Belum ada pembelian berincian pada periode ini.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[32rem] text-left text-xs">
            <thead className="text-neutral-500">
              <tr>
                <th scope="col" className="py-2 pr-3">
                  Barang
                </th>
                <th scope="col" className="py-2 pr-3">
                  Jumlah
                </th>
                <th scope="col" className="py-2 pr-3">
                  Transaksi
                </th>
                <th scope="col" className="py-2 pr-3">
                  Rata-rata/unit
                </th>
                <th scope="col" className="py-2 text-right">
                  Total
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr
                  key={`${row.itemName.toLocaleLowerCase('id-ID')}|${row.unit.toLocaleLowerCase('id-ID')}`}
                  className="border-t border-neutral-100"
                >
                  <th scope="row" className="py-2 pr-3 font-semibold">
                    {row.itemName}{' '}
                    <span className="font-normal text-neutral-500">({row.unit})</span>
                  </th>
                  <td className="py-2 pr-3">
                    {String(row.quantity)} {row.unit}
                  </td>
                  <td className="py-2 pr-3">{String(row.expenseCount)}</td>
                  <td className="py-2 pr-3">{rupiah(row.avgUnitPrice)}</td>
                  <td className="py-2 text-right font-bold">{rupiah(row.amount)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}
