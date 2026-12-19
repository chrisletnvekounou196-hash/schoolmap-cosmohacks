"""Couleur unique par matiere : preset libre, sinon generation HSL (angle d'or)."""
import random

ANGLE_DOR = 137.508

PRESETS_COULEUR = [
    {"hex": "#2563eb", "badgeBg": "#dbeafe", "badgeText": "#1e3a8a", "border": "#93c5fd"},
    {"hex": "#059669", "badgeBg": "#d1fae5", "badgeText": "#064e3b", "border": "#6ee7b7"},
    {"hex": "#e11d48", "badgeBg": "#ffe4e6", "badgeText": "#881337", "border": "#fda4af"},
    {"hex": "#7c3aed", "badgeBg": "#ede9fe", "badgeText": "#4c1d95", "border": "#c4b5fd"},
    {"hex": "#d97706", "badgeBg": "#fef3c7", "badgeText": "#78350f", "border": "#fcd34d"},
    {"hex": "#0891b2", "badgeBg": "#cffafe", "badgeText": "#164e63", "border": "#67e8f9"},
    {"hex": "#4f46e5", "badgeBg": "#e0e7ff", "badgeText": "#312e81", "border": "#a5b4fc"},
    {"hex": "#16a34a", "badgeBg": "#dcfce7", "badgeText": "#14532d", "border": "#86efac"},
    {"hex": "#ea580c", "badgeBg": "#ffedd5", "badgeText": "#7c2d12", "border": "#fdba74"},
    {"hex": "#db2777", "badgeBg": "#fce7f3", "badgeText": "#831843", "border": "#f9a8d4"},
    {"hex": "#0d9488", "badgeBg": "#ccfbf1", "badgeText": "#134e4a", "border": "#5eead4"},
    {"hex": "#9333ea", "badgeBg": "#f3e8ff", "badgeText": "#581c87", "border": "#d8b4fe"},
]


def creer_couleur_unique(matieres_existantes, decalage=0):
    utilisees = {(m.get("color") or {}).get("hex", "").lower() for m in matieres_existantes}
    for i in range(len(PRESETS_COULEUR)):
        candidat = PRESETS_COULEUR[(i + decalage) % len(PRESETS_COULEUR)]
        if candidat["hex"].lower() not in utilisees:
            return dict(candidat)

    pas = len(matieres_existantes) + decalage + 1
    while True:
        teinte = round((pas * ANGLE_DOR) % 360)
        hexad = f"hsl({teinte}, 68%, 42%)"
        if hexad.lower() not in utilisees:
            return {
                "hex": hexad,
                "badgeBg": f"hsl({teinte}, 78%, 92%)",
                "badgeText": f"hsl({teinte}, 72%, 24%)",
                "border": f"hsl({teinte}, 68%, 74%)",
            }
        pas += 1


def garantir_couleurs_uniques(matieres):
    vues = set()
    for index, matiere in enumerate(matieres):
        actuel = ((matiere.get("color") or {}).get("hex") or "").lower()
        if not actuel or actuel in vues:
            autres = matieres[:index]
            matiere["color"] = creer_couleur_unique(autres, index)
        vues.add(matiere["color"]["hex"].lower())


def nouvelle_couleur_aleatoire(matieres, matiere_id, etat_melange=None):
    autres = [m for m in matieres if m["id"] != matiere_id]
    decalage = random.randint(1, 11)
    return creer_couleur_unique(autres, decalage)
