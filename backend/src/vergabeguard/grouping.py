from dataclasses import dataclass

from pydantic import BaseModel

from vergabeguard.claude_ai import ask
from vergabeguard.errors import InputError
from vergabeguard.gaeb_io import Tender, TenderItem

MAX_GROUPS = 6

TRADE_RULES: tuple[tuple[str, str, tuple[str, ...]], ...] = (
    (
        "site",
        "Baustelleneinrichtung & Sicherung",
        ("baustell", "bauzaun", "staubschutz", "baustrom", "verkehrssicherung", "einricht"),
    ),
    (
        "stripout",
        "Entkernung & Schadstoffe",
        ("entkern", "bodenbel", "floor-flex", "decke", "mineralfaser", "tür", "fenster", "fassad", "elektro", "heiz"),
    ),
    (
        "demolition",
        "Rohbauabbruch & Erdbau",
        ("abbruch", "rohbau", "bodenplatte", "fundament", "bauschutt", "baugrube", "erdarbeit"),
    ),
    (
        "disposal",
        "Entsorgung & Verwertung",
        ("entsorg", "verwert", "abfall", "altholz", "gips", "betonbruch", "deponie"),
    ),
    (
        "daywork",
        "Stundenlohn- & Regiearbeiten",
        ("facharbeiter", "helfer", "stundenlohn", "bagger", "fahrer", "regie"),
    ),
)

PREFIX_LABELS = {
    "01": ("site", "Baustelleneinrichtung & Sicherung", "Zusammenfassung der Baustelleneinrichtung und Sicherung."),
    "02": ("stripout", "Entkernung & Schadstoffe", "Innenausbau-, Fassaden- und potenzielle Schadstoffpositionen."),
    "03": ("demolition", "Rohbauabbruch & Erdbau", "Maschineller Abbruch, Fundamente, Brechen und Erdbau."),
    "04": ("disposal", "Entsorgung & Verwertung", "Abfall-, Verwertungs- und Entsorgungspositionen."),
    "05": ("daywork", "Stundenlohn- & Regiearbeiten", "Personal- und Gerätestunden für Nachweisarbeiten."),
}


@dataclass(frozen=True)
class ItemGroup:
    group_id: str
    label: str
    rationale: str
    ozs: tuple[str, ...]


@dataclass(frozen=True)
class GroupingResult:
    groups: tuple[ItemGroup, ...]
    by_claude: bool
    user_corrected: bool
    feedback_note: str


class GroupOut(BaseModel):
    label: str
    rationale: str
    ozs: list[str]


class GroupsOut(BaseModel):
    groups: list[GroupOut]


def _oz_prefix(oz: str) -> str:
    dot = oz.find(".")
    return oz[:dot] if dot > 0 else ""


def _unique_id(label: str, used: set[str]) -> str:
    base = "".join(ch if ch.isalnum() else "_" for ch in label.lower()).strip("_") or "group"
    candidate = base[:32]
    suffix = 2
    while candidate in used:
        candidate = f"{base[:28]}_{suffix}"
        suffix += 1
    used.add(candidate)
    return candidate


def _classify_item(item: TenderItem) -> tuple[str, str]:
    text = f"{item.short_text} {item.long_text}".lower()
    for group_id, label, keywords in TRADE_RULES:
        if any(word in text for word in keywords):
            return group_id, label
    prefix = _oz_prefix(item.oz)
    if prefix in PREFIX_LABELS:
        return PREFIX_LABELS[prefix][0], PREFIX_LABELS[prefix][1]
    if prefix:
        return f"oz_{prefix}", f"Leistungsbereich {prefix}"
    return "other", "Weitere Bauleistungen"


def _fallback_groups(tender: Tender) -> GroupingResult:
    prefixes = {_oz_prefix(item.oz) for item in tender.items}
    use_prefix = bool(prefixes) and all(p in PREFIX_LABELS for p in prefixes)
    buckets: dict[str, tuple[str, str, list[str]]] = {}
    for item in tender.items:
        if use_prefix:
            prefix = _oz_prefix(item.oz)
            gid, label, rationale = PREFIX_LABELS[prefix]
        else:
            gid, label = _classify_item(item)
            rationale = "Automatische Gewerk-Zuordnung aus Leistungsverzeichnis-Schlüsselwörtern."
        if gid not in buckets:
            buckets[gid] = (label, rationale, [])
        buckets[gid][2].append(item.oz)

    ordered = list(buckets.items())
    if len(ordered) > MAX_GROUPS:
        kept = ordered[: MAX_GROUPS - 1]
        rest_ozs = [oz for _, (_, _, ozs) in ordered[MAX_GROUPS - 1 :] for oz in ozs]
        kept.append(("other", ("Sonstige Leistungen", "Zusammengefasste übrige Positionen.", rest_ozs)))
        ordered = kept

    groups = tuple(
        ItemGroup(group_id=gid, label=label, rationale=rationale, ozs=tuple(ozs))
        for gid, (label, rationale, ozs) in ordered
        if ozs
    )
    return GroupingResult(groups=groups, by_claude=False, user_corrected=False, feedback_note="")


def _validated_groups(
    tender: Tender,
    raw_groups: list[GroupOut],
    *,
    by_claude: bool,
    user_corrected: bool,
    feedback_note: str,
) -> GroupingResult | None:
    expected = {item.oz for item in tender.items}
    order = {item.oz: idx for idx, item in enumerate(tender.items)}
    seen: set[str] = set()
    used_ids: set[str] = set()
    built: list[ItemGroup] = []
    for entry in raw_groups:
        label = entry.label.strip()
        if not label or not entry.ozs:
            continue
        cleaned_ozs: list[str] = []
        for oz in entry.ozs:
            if oz not in expected or oz in seen:
                return None
            seen.add(oz)
            cleaned_ozs.append(oz)
        if not cleaned_ozs:
            continue
        cleaned_ozs.sort(key=lambda code: order[code])
        built.append(
            ItemGroup(
                group_id=_unique_id(label, used_ids),
                label=label,
                rationale=entry.rationale.strip(),
                ozs=tuple(cleaned_ozs),
            )
        )
    if seen != expected or not built:
        return None
    return GroupingResult(
        groups=tuple(built),
        by_claude=by_claude,
        user_corrected=user_corrected,
        feedback_note=feedback_note,
    )


def group_items(tender: Tender) -> GroupingResult:
    items_text = "\n".join(f"OZ {i.oz} | {i.short_text}" for i in tender.items)
    result = ask(
        "Du strukturierst Leistungsverzeichnisse im deutschen Kommunalbau nach Gewerken (DIN 276 / VOB/C). "
        "Ordne jede angegebene OZ genau einer von 3 bis 6 sinnvollen Gewerkegruppen zu. "
        "Keine OZ erfinden, weglassen oder doppelt zuordnen. Keine Preise oder Zahlen berechnen.",
        f"Projekt: {tender.project_name}\nPositionen:\n{items_text}\n\n"
        "Gib 3 bis 6 Gruppen mit knappem deutschem Titel (label, max. 5 Wörter), kurzer Begründung (rationale, "
        "ein Satz) und der vollständigen Liste der zugehörigen OZ-Nummern (ozs) zurück.",
        GroupsOut,
    )
    if result is not None:
        validated = _validated_groups(
            tender,
            result.groups,
            by_claude=True,
            user_corrected=False,
            feedback_note="",
        )
        if validated is not None:
            return validated
    return _fallback_groups(tender)


def _move_item(
    tender: Tender,
    current: GroupingResult,
    *,
    oz: str,
    target_group_id: str | None,
    new_label: str | None,
    note: str,
) -> GroupingResult:
    expected = {item.oz for item in tender.items}
    if oz not in expected:
        raise InputError("unknown_item", f"Unbekannte OZ: {oz}", items=oz)

    clean_new_label = (new_label or "").strip()
    target_id = (target_group_id or "").strip() or None
    if target_id is None and not clean_new_label:
        raise InputError("group_feedback_unclear", "Bitte Zielgruppe oder neuen Gruppennamen angeben.")

    order = {item.oz: idx for idx, item in enumerate(tender.items)}
    used_ids = {g.group_id for g in current.groups}
    groups = list(current.groups)

    if target_id is not None and all(g.group_id != target_id for g in groups):
        raise InputError("unknown_group", f"Unbekannte Gruppe: {target_id}")

    updated: list[ItemGroup] = []
    placed = False
    for group in groups:
        members = [code for code in group.ozs if code != oz]
        if group.group_id == target_id or (target_id is None and group.label.lower() == clean_new_label.lower()):
            members.append(oz)
            members.sort(key=lambda code: order[code])
            label = clean_new_label if clean_new_label and group.group_id == target_id else group.label
            updated.append(
                ItemGroup(
                    group_id=group.group_id,
                    label=label,
                    rationale=group.rationale,
                    ozs=tuple(members),
                )
            )
            placed = True
        elif members:
            updated.append(
                ItemGroup(
                    group_id=group.group_id,
                    label=group.label,
                    rationale=group.rationale,
                    ozs=tuple(members),
                )
            )

    if not placed:
        updated.append(
            ItemGroup(
                group_id=_unique_id(clean_new_label, used_ids),
                label=clean_new_label,
                rationale=note or "Vom Sachbearbeiter angelegte Gruppe.",
                ozs=(oz,),
            )
        )

    return GroupingResult(
        groups=tuple(updated),
        by_claude=current.by_claude,
        user_corrected=True,
        feedback_note=note,
    )


def apply_group_feedback(
    tender: Tender,
    current: GroupingResult,
    *,
    oz: str = "",
    target_group_id: str | None = None,
    new_label: str | None = None,
    note: str = "",
    reset: bool = False,
) -> GroupingResult:
    if reset:
        return group_items(tender)

    clean_oz = oz.strip()
    clean_note = note.strip()
    clean_new_label = (new_label or "").strip() or None
    clean_target = (target_group_id or "").strip() or None

    if clean_oz:
        return _move_item(
            tender,
            current,
            oz=clean_oz,
            target_group_id=clean_target,
            new_label=clean_new_label,
            note=clean_note,
        )

    if not clean_note:
        raise InputError("group_feedback_unclear", "Bitte eine Korrektur oder einen Hinweis zur Gruppierung angeben.")

    current_text = "\n".join(f"- {g.label} ({g.group_id}): {', '.join(g.ozs)}" for g in current.groups)
    items_text = "\n".join(f"OZ {i.oz} | {i.short_text}" for i in tender.items)
    result = ask(
        "Du passt eine bestehende LV-Gruppierung nach dem Feedback der Sachbearbeitung an. "
        "Behalte alle übrigen Zuordnungen stabil und ordne jede OZ des LV genau einmal zu.",
        f"Positionen:\n{items_text}\n\nAktuelle Gruppierung:\n{current_text}\n\n"
        f"Feedback der Sachbearbeitung: {clean_note}\n\n"
        "Gib die aktualisierten Gruppen mit label, rationale und vollständiger Liste ozs zurück.",
        GroupsOut,
    )
    if result is not None:
        validated = _validated_groups(
            tender,
            result.groups,
            by_claude=True,
            user_corrected=True,
            feedback_note=clean_note,
        )
        if validated is not None:
            return validated

    mentioned_oz = next((item.oz for item in tender.items if item.oz in clean_note), "")
    matched_group = next((g for g in current.groups if g.label.lower() in clean_note.lower()), None)
    if mentioned_oz and matched_group is not None:
        return _move_item(
            tender,
            current,
            oz=mentioned_oz,
            target_group_id=matched_group.group_id,
            new_label=None,
            note=clean_note,
        )
    if mentioned_oz and clean_new_label:
        return _move_item(
            tender,
            current,
            oz=mentioned_oz,
            target_group_id=None,
            new_label=clean_new_label,
            note=clean_note,
        )
    raise InputError(
        "group_feedback_unclear",
        "Hinweis ohne API-Schlüssel nicht eindeutig: Bitte Position (OZ) und Zielgruppe direkt wählen.",
    )
