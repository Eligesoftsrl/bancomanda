"""File Excel degli ordini di un periodo (per il commercialista)."""
from datetime import datetime, timezone
from io import BytesIO
from zoneinfo import ZoneInfo

from openpyxl import Workbook
from openpyxl.styles import Alignment, Font, PatternFill
from openpyxl.utils import get_column_letter

ROME = ZoneInfo("Europe/Rome")
STATUS_LABELS = {
    "in_attesa": "In attesa", "in_preparazione": "In preparazione", "pronto": "Pronto",
    "sospeso": "Sospeso", "consegnato": "Consegnato", "annullato": "Annullato",
}
SERVICE_LABELS = {"in_sede": "In sede", "da_ritirare": "Da ritirare", "da_consegnare": "Da consegnare"}
CHANNEL_LABELS = {"persona": "Di persona", "telefono": "Telefono", "whatsapp": "WhatsApp"}
EURO = '#,##0.00 "€"'
HEAD_FILL = PatternFill("solid", fgColor="E5F5FF")
BOLD = Font(bold=True)


def _day(iso: str):
    return datetime.strptime(iso, "%Y-%m-%d").date()


def _time(created) -> str:
    if not isinstance(created, datetime):
        return ""
    if created.tzinfo is None:
        created = created.replace(tzinfo=timezone.utc)
    return created.astimezone(ROME).strftime("%H:%M")


def _dishes(order: dict) -> str:
    return ", ".join(f"{i.get('quantity', 1)}× {i.get('dishName', '')}" for i in order.get("items") or [])


def _header(ws, row: int, labels: list):
    for col, label in enumerate(labels, 1):
        cell = ws.cell(row=row, column=col, value=label)
        cell.font = BOLD
        cell.fill = HEAD_FILL
        cell.alignment = Alignment(vertical="center")


def _widths(ws, widths: list):
    for col, w in enumerate(widths, 1):
        ws.column_dimensions[get_column_letter(col)].width = w


def filters_text(customer, status, unpaid_only) -> str:
    parts = []
    if customer:
        parts.append(f'cliente "{customer}"')
    if status:
        parts.append(f"stato {STATUS_LABELS.get(status, status)}")
    if unpaid_only:
        parts.append("solo da pagare")
    return "Filtri: " + " · ".join(parts) if parts else "Tutti gli ordini"


def build_orders_workbook(orders: list, start: str, end: str, filters: str) -> bytes:
    wb = Workbook()
    ws = wb.active
    ws.title = "Ordini"
    period = f"Ordini dal {_day(start):%d/%m/%Y} al {_day(end):%d/%m/%Y}"
    ws["A1"] = period
    ws["A1"].font = Font(bold=True, size=14)
    ws["A2"] = filters
    columns = ["Data", "N°", "Ora", "Cliente", "Servizio", "Canale", "Piatti", "Stato", "Pagato", "Totale"]
    _header(ws, 4, columns)
    by_day: dict = {}
    row = 5
    for o in orders:
        cancelled = o.get("status") == "annullato"
        total = round(float(o.get("total") or 0), 2)
        ws.append([
            _day(o["menuDate"]), o.get("orderNumber"), _time(o.get("createdAt")), o.get("customerName") or "",
            SERVICE_LABELS.get(o.get("serviceType"), o.get("serviceType") or ""),
            CHANNEL_LABELS.get(o.get("channel"), o.get("channel") or ""), _dishes(o),
            STATUS_LABELS.get(o.get("status"), o.get("status") or ""), "Sì" if o.get("isPaid") else "No", total,
        ])
        ws.cell(row=row, column=1).number_format = "DD/MM/YYYY"
        ws.cell(row=row, column=10).number_format = EURO
        if not cancelled:
            day = by_day.setdefault(o["menuDate"], [0, 0.0])
            day[0] += 1
            day[1] += total
        row += 1
    ws.cell(row=row + 1, column=9, value="Totale").font = BOLD
    grand = ws.cell(row=row + 1, column=10, value=round(sum(d[1] for d in by_day.values()), 2))
    grand.font = BOLD
    grand.number_format = EURO
    ws.cell(row=row + 2, column=1, value="Gli ordini annullati compaiono nell'elenco ma non sono conteggiati nei totali.").font = Font(italic=True, color="5A6A85")
    ws.freeze_panes = "A5"
    ws.auto_filter.ref = f"A4:J{max(row - 1, 4)}"
    _widths(ws, [12, 6, 7, 26, 14, 12, 60, 16, 8, 12])

    days = wb.create_sheet("Totali per giorno")
    days["A1"] = period
    days["A1"].font = Font(bold=True, size=14)
    days["A2"] = filters
    _header(days, 4, ["Data", "Ordini", "Incasso"])
    r = 5
    for key in sorted(by_day):
        count, revenue = by_day[key]
        days.append([_day(key), count, round(revenue, 2)])
        days.cell(row=r, column=1).number_format = "DD/MM/YYYY"
        days.cell(row=r, column=3).number_format = EURO
        r += 1
    days.cell(row=r, column=1, value="Totale").font = BOLD
    days.cell(row=r, column=2, value=sum(d[0] for d in by_day.values())).font = BOLD
    total_cell = days.cell(row=r, column=3, value=round(sum(d[1] for d in by_day.values()), 2))
    total_cell.font = BOLD
    total_cell.number_format = EURO
    days.freeze_panes = "A5"
    _widths(days, [14, 10, 14])

    buf = BytesIO()
    wb.save(buf)
    return buf.getvalue()
