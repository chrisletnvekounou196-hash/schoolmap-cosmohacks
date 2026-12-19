"""Planificateur de revisions : dates, regularite, generation de semaine."""
import datetime

from . import formules
from .etat import nouvel_id

JOURS_FR = ["lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi", "dimanche"]
MOIS_FR = [
    "janvier", "fevrier", "mars", "avril", "mai", "juin",
    "juillet", "aout", "septembre", "octobre", "novembre", "decembre",
]


def date_iso(jour):
    return jour.isoformat()


def parser_iso(texte):
    return datetime.date.fromisoformat(str(texte)[:10])


def formater_date_fr(texte_iso):
    jour = parser_iso(texte_iso)
    return f"{JOURS_FR[jour.weekday()]} {jour.day} {MOIS_FR[jour.month - 1]} {jour.year}"


def semaine_a_partir_du_lundi(ancre):
    lundi = ancre - datetime.timedelta(days=ancre.weekday())
    return [lundi + datetime.timedelta(days=i) for i in range(7)]


def grille_du_mois(ancre):
    premier = ancre.replace(day=1)
    decalage = premier.weekday()  # lundi = 0, comme l'affichage JS d'origine
    if ancre.month == 12:
        mois_suivant = datetime.date(ancre.year + 1, 1, 1)
    else:
        mois_suivant = datetime.date(ancre.year, ancre.month + 1, 1)
    jours_dans_mois = (mois_suivant - premier).days
    cases = ((decalage + jours_dans_mois + 6) // 7) * 7
    depart = premier - datetime.timedelta(days=decalage)
    return [depart + datetime.timedelta(days=i) for i in range(cases)]


def calculer_streak(plan, aujourd_hui=None):
    """Jours consecutifs valides en remontant depuis aujourd'hui (tolere aujourd'hui vide)."""
    curseur = aujourd_hui or datetime.date.today()
    serie = 0
    for i in range(60):
        taches = plan.get(date_iso(curseur), []) if isinstance(plan, dict) else []
        if taches and all(t.get("done") for t in taches):
            serie += 1
            curseur -= datetime.timedelta(days=1)
        elif i == 0:
            curseur -= datetime.timedelta(days=1)
        else:
            break
    return serie


def construire_pool(previsions):
    """Seances pertinentes par matiere selon l'ecart a la cible et le coefficient."""
    pool = []
    for item in previsions:
        if item["average"] is not None:
            ecart = max(0.0, item["targetSubAvg"] - item["average"])
        else:
            ecart = 1.5
        urgence = ecart * 1.8 + float(item["weight"]) * 0.65
        nombre_seances = 4 if urgence >= 4.5 else 3 if urgence >= 2.8 else 2 if urgence >= 1.5 else 1

        en_attente = next(
            ((k, v) for k, v in item["evalTargets"].items() if not v["done"]), None
        )
        etiquette = formules.etiquette_variable(en_attente[0]) if en_attente else "les interrogations"
        note_visee = en_attente[1]["target"] if en_attente else item["targetInterro"]

        activites = [
            (
                f"Exercices cibles : {item['name']}",
                f"Entrainement sur les points cles pour viser {float(note_visee):.1f}/20 sur {etiquette}.",
                60 if nombre_seances >= 3 else 45,
            ),
            (
                f"Fiche methode et revision : {item['name']}",
                "Revoir le cours, refaire les exemples types et verifier les erreurs frequentes.",
                45,
            ),
            (
                f"Sujet type chronometre : {item['name']}",
                f"Simulation en conditions reelles avant {etiquette} (objectif {float(item['targetSubAvg']):.1f}/20).",
                60,
            ),
            (
                f"Consolidation rapide : {item['name']}",
                "Questions courtes et verification des formules ou notions essentielles.",
                30,
            ),
        ]

        for i in range(nombre_seances):
            titre, detail, duree = activites[i % len(activites)]
            pool.append(
                {"subjectId": item["id"], "title": titre, "detail": detail, "duration": duree}
            )
    return pool


def generer_semaine(etat, previsions, date_selectionnee_iso):
    """Repartit les seances du lundi au samedi de la semaine de la date choisie."""
    if not previsions:
        return None
    pool = construire_pool(previsions)
    semaine = semaine_a_partir_du_lundi(parser_iso(date_selectionnee_iso))[:6]
    for jour in semaine:
        etat["studyPlan"][date_iso(jour)] = []
    for index, seance in enumerate(pool):
        iso = date_iso(semaine[index % len(semaine)])
        etat["studyPlan"][iso].append(
            {
                "id": f"{nouvel_id('auto_')}_{index}",
                "subjectId": seance["subjectId"],
                "title": seance["title"],
                "detail": seance["detail"],
                "duration": seance["duration"],
                "done": False,
            }
        )
    return {"dateSelectionnee": date_iso(semaine[0]), "nbSeances": len(pool)}
