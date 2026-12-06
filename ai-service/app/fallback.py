"""Rule-based summary used when there is no data or Gemini cannot answer."""

from app.clock import now_wib
from app.schemas import AssistantResponse, SalesSummary

PERIOD_LABELS = {"today": "Hari ini", "7days": "7 hari terakhir", "month": "Bulan ini"}


def rupiah(value: int) -> str:
    return f"Rp{value:,}".replace(",", ".")


def build_fallback(data: SalesSummary) -> AssistantResponse:
    label = PERIOD_LABELS[data.period]
    highlights: list[str] = []
    recommendations: list[str] = []

    if data.kpi.order_count == 0:
        summary = f"Belum ada data penjualan untuk periode {label.lower()}."
        spoken = summary
    else:
        headline = f"{label} omset {rupiah(data.kpi.total_omset)} dari {data.kpi.order_count} pesanan"
        summary = headline + _comparison(data) + "."
        spoken = headline + "."

        if data.top_menu:
            top = max(data.top_menu, key=lambda item: item.qty)
            highlights.append(f"Menu paling banyak terjual: {top.name} ({top.qty}).")
        if data.peak_hours:
            busiest = max(data.peak_hours, key=lambda h: h.orders)
            quietest = min(data.peak_hours, key=lambda h: h.orders)
            peak = f"Jam paling ramai pukul {busiest.hour:02d}.00 dengan {busiest.orders} pesanan."
            highlights.append(peak)
            spoken += " " + peak
            if quietest.orders < busiest.orders:
                recommendations.append(
                    f"Pertimbangkan promo pada pukul {quietest.hour:02d}.00 "
                    f"yang paling sepi ({quietest.orders} pesanan)."
                )
        if data.kpi.void_count:
            highlights.append(f"Transaksi dibatalkan: {data.kpi.void_count}.")

    highlights += [f"Stok {item.name} tersisa {item.stock}." for item in data.low_stock or []]

    return AssistantResponse(
        summary=summary,
        highlights=highlights,
        recommendations=recommendations,
        spoken_summary=spoken,
        in_scope=True,
        source="rule_based",
        model=None,
        generated_at=now_wib(),
    )


def _comparison(data: SalesSummary) -> str:
    if data.previous_kpi is None:
        return ""
    current, previous = data.kpi.total_omset, data.previous_kpi.total_omset
    if current == previous:
        return ", sama dengan periode sebelumnya"
    direction = "naik" if current > previous else "turun"
    return f", {direction} dibanding periode sebelumnya ({rupiah(previous)})"
