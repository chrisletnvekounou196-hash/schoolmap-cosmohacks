"""Analyse globale : moyennes, previsions par epreuve, plafond 18/20, sauvetage.

Portage Python de l'ancien runAnalytics() JavaScript, a l'identique :
- l'evaluation d'une formule passe par moteur_c (noyau C, ou repli Python)
- la note requise sur les epreuves manquantes est resolue par dichotomie
- le surplus au-dela de 18/20 sur les devoirs plafonnes est reporte
"""
import math

from . import formules, moteur_c, planification


def statistiques_matiere(etat, matiere_id):
    # Seules les notes de la periode active comptent dans cette matiere :
    # les notes des autres trimestres/semestres restent conservees dans
    # l'etat, mais sont ignorees par les calculs de la periode affichee.
    notes = [
        n
        for n in etat["grades"]
        if n["subjectId"] == matiere_id and formules.note_dans_periode_active(n, etat)
    ]
    interrogations = [n for n in notes if n["type"] == "interro"]
    if interrogations:
        moyenne_interro = sum(float(n["value"]) for n in interrogations) / len(interrogations)
    else:
        moyenne_interro = None

    carte_evaluations = {}
    for cle in formules.variables_formule(etat):
        if cle == "interro":
            carte_evaluations[cle] = {"value": moyenne_interro, "recordId": None}
        else:
            trouvee = next((n for n in notes if n["type"] == cle), None)
            if trouvee is None:
                carte_evaluations[cle] = {"value": None, "recordId": None}
            else:
                carte_evaluations[cle] = {"value": float(trouvee["value"]), "recordId": trouvee["id"]}

    valeurs = {"interro": moyenne_interro}
    for cle, info in carte_evaluations.items():
        if cle != "interro":
            valeurs[cle] = info["value"]

    return {
        "average": moteur_c.evaluer_formule(etat["formulaTokens"], valeurs, etat),
        "interroAvg": moyenne_interro,
        "interrogations": interrogations,
        "evalMap": carte_evaluations,
        "totalCount": len(notes),
    }


def _series_evolution(etat):
    """Moyenne generale recalculée apres chaque note (courbe du tableau de bord)."""
    objectif = float(etat["targetAverage"])
    etiquettes = ["Debut"]
    serie_reelle = [None]
    serie_objectif = [objectif]

    cumul = []
    notes_periode = [n for n in etat["grades"] if formules.note_dans_periode_active(n, etat)]
    for index, note in enumerate(notes_periode):
        cumul.append(note)
        numerateur = 0.0
        denominateur = 0.0
        for matiere in etat["subjects"]:
            notes_matiere = [n for n in cumul if n["subjectId"] == matiere["id"]]
            if not notes_matiere:
                continue
            interros = [n for n in notes_matiere if n["type"] == "interro"]
            moyenne_interro = (
                sum(float(n["value"]) for n in interros) / len(interros) if interros else None
            )
            valeurs = {"interro": moyenne_interro}
            for n in notes_matiere:
                if n["type"] != "interro":
                    valeurs[n["type"]] = float(n["value"])
            moyenne = moteur_c.evaluer_formule(etat["formulaTokens"], valeurs, etat)
            if moyenne is not None:
                numerateur += moyenne * float(matiere["weight"])
                denominateur += float(matiere["weight"])

        matiere_note = next((m for m in etat["subjects"] if m["id"] == note["subjectId"]), None)
        court = (matiere_note["name"][:6] if matiere_note else "")
        etiquettes.append(f"#{index + 1} {court}")
        serie_objectif.append(objectif)
        serie_reelle.append(round(numerateur / denominateur, 2) if denominateur > 0 else None)

    etiquettes.append("Objectif")
    serie_objectif.append(objectif)
    serie_reelle.append(None)
    return {"etiquettes": etiquettes, "reel": serie_reelle, "objectif": serie_objectif}


def analyser(etat):
    jetons = etat["formulaTokens"]
    poids_total = sum(float(m["weight"]) for m in etat["subjects"])
    devoirs = formules.devoirs_seuls(etat)
    extras = formules.evaluations_supplementaires(etat)
    cles_hors_interro = devoirs + extras

    lignes = []
    for matiere in etat["subjects"]:
        stats = statistiques_matiere(etat, matiere["id"])
        lignes.append(
            {
                **matiere,
                **stats,
                "cappedDevoir": formules.est_matiere_plafonnee(matiere["name"]),
            }
        )

    somme_ponderee = 0.0
    poids_evalues = 0.0
    for ligne in lignes:
        if ligne["average"] is not None:
            somme_ponderee += ligne["average"] * float(ligne["weight"])
            poids_evalues += float(ligne["weight"])

    moyenne_actuelle = somme_ponderee / poids_evalues if poids_evalues > 0 else None
    ecart = (
        moyenne_actuelle - float(etat["targetAverage"]) if moyenne_actuelle is not None else None
    )

    points_acquis = 0.0
    poids_restant = 0.0
    plafond_general = 0.0

    for ligne in lignes:
        poids = float(ligne["weight"])
        devoir_max = 18.0 if ligne["cappedDevoir"] else 20.0

        if ligne["interroAvg"] is not None:
            nb_interros = len(ligne["interrogations"])
            ia = ligne["interroAvg"]
            entree_max = {"interro": max(ia, (ia * nb_interros + 20) / (nb_interros + 1))}
        else:
            entree_max = {"interro": 20.0}
        for cle in cles_hors_interro:
            existant = ligne["evalMap"].get(cle, {}).get("value")
            plafond_cle = devoir_max if formules.est_devoir(cle) else 20.0
            entree_max[cle] = existant if existant is not None else plafond_cle

        moyenne_max = moteur_c.evaluer_formule(jetons, entree_max, etat)
        if moyenne_max is None:
            moyenne_max = 20.0
        plafond_general += (moyenne_max * poids) / (poids_total or 1)

        cases = 1 + len(cles_hors_interro)
        remplies = 1 if ligne["interroAvg"] is not None else 0
        for cle in cles_hors_interro:
            if ligne["evalMap"].get(cle, {}).get("value") is not None:
                remplies += 1
        fraction_faite = remplies / cases if cases else 0
        if ligne["average"] is not None and fraction_faite > 0:
            points_acquis += ligne["average"] * fraction_faite * poids
            poids_restant += (1 - fraction_faite) * poids
        else:
            poids_restant += poids

    note_brute_restante = float(etat["targetAverage"])
    if moyenne_actuelle is not None and poids_restant > 0.05:
        note_brute_restante = (
            (float(etat["targetAverage"]) * poids_total) - points_acquis
        ) / poids_restant
    note_restante = max(0.0, min(20.0, note_brute_restante))

    ajustements = [1.15 if ligne["isStrong"] else -0.35 for ligne in lignes]
    if poids_total > 0:
        ajustement_moyen = (
            sum(a * float(ligne["weight"]) for a, ligne in zip(ajustements, lignes)) / poids_total
        )
    else:
        ajustement_moyen = 0.0

    previsions = []
    for index, ligne in enumerate(lignes):
        cible_personnelle = ligne.get("customTarget")
        if isinstance(cible_personnelle, (int, float)) and not (
            isinstance(cible_personnelle, float) and math.isnan(cible_personnelle)
        ):
            cible_matiere = float(cible_personnelle)
        else:
            brute = note_restante + (ajustements[index] - ajustement_moyen)
            if ligne["average"] is not None and ligne["average"] > brute:
                brute = min(19.5, (ligne["average"] + brute) / 2 + 0.25)
            cible_matiere = max(10.0, min(19.5, brute))

        connues = {"interro": ligne["interroAvg"]}
        manquantes = []
        if ligne["interroAvg"] is None:
            manquantes.append("interro")
        for cle in cles_hors_interro:
            valeur = ligne["evalMap"].get(cle, {}).get("value")
            connues[cle] = valeur
            if valeur is None:
                manquantes.append(cle)

        exacte = moteur_c.resoudre_note(
            jetons, connues, manquantes if manquantes else ["interro"], cible_matiere, etat
        )

        objectifs_epreuves = {}
        debordement = 0.0
        for cle in cles_hors_interro:
            existante = ligne["evalMap"].get(cle, {}).get("value")
            if existante is not None:
                objectifs_epreuves[cle] = {"target": existante, "done": True, "capped": False}
            else:
                requise = max(8.0, exacte)
                plafonnee = False
                if formules.est_devoir(cle) and ligne["cappedDevoir"] and requise > 18:
                    debordement += (requise - 18) * (1 / (len(cles_hors_interro) + 1)) * float(
                        ligne["weight"]
                    )
                    requise = 18.0
                    plafonnee = True
                else:
                    requise = min(20.0, requise)
                objectifs_epreuves[cle] = {"target": requise, "done": False, "capped": plafonnee}

        previsions.append(
            {
                **ligne,
                "targetSubAvg": cible_matiere,
                "exactNeeded": exacte,
                "targetInterro": max(8.0, min(20.0, exacte)),
                "evalTargets": objectifs_epreuves,
                "overflowPoints": debordement,
                "shiftedPoints": 0.0,
            }
        )

    debordement_total = sum(p["overflowPoints"] for p in previsions)
    noms_plafonnes = [
        p["name"]
        for p in previsions
        if any(info["capped"] for info in p["evalTargets"].values())
    ]

    if debordement_total > 0.01:
        receveuses = [p for p in previsions if not p["cappedDevoir"] and p["targetSubAvg"] < 19.2]
        poids_receveuses = sum(float(p["weight"]) for p in receveuses)
        if poids_receveuses > 0:
            par_poids = debordement_total / poids_receveuses
            nouvelles = []
            for prevision in previsions:
                if not prevision["cappedDevoir"] and prevision["targetSubAvg"] < 19.2:
                    nouvelle_cible = min(19.5, prevision["targetSubAvg"] + par_poids)
                    gain = nouvelle_cible - prevision["targetSubAvg"]
                    nouveaux_objectifs = {}
                    for cle, info in prevision["evalTargets"].items():
                        if info["done"]:
                            nouveaux_objectifs[cle] = info
                        else:
                            nouveaux_objectifs[cle] = {
                                **info,
                                "target": min(20.0, info["target"] + gain),
                            }
                    nouvelles.append(
                        {
                            **prevision,
                            "targetSubAvg": nouvelle_cible,
                            "targetInterro": min(20.0, prevision["targetInterro"] + gain),
                            "evalTargets": nouveaux_objectifs,
                            "shiftedPoints": gain,
                        }
                    )
                else:
                    nouvelles.append(prevision)
            previsions = nouvelles

    for prevision in previsions:
        if prevision["average"] is not None:
            delta = prevision["targetSubAvg"] - prevision["average"]
        else:
            delta = prevision["targetSubAvg"] - float(etat["targetAverage"])
        prevision["delta"] = delta
        prevision["priorityScore"] = (
            (max(0.5, delta) * float(prevision["weight"])) / poids_total if poids_total > 0 else 0.0
        )

    impossible = moyenne_actuelle is not None and (
        note_brute_restante > 20.001
        or float(etat["targetAverage"]) > plafond_general + 0.01
    )
    plafond_borne = min(20.0, plafond_general)
    cible_sauvetage = (
        round(max(moyenne_actuelle or 10, min(plafond_general - 0.1, plafond_general * 0.96)), 2)
        if poids_total > 0
        else float(etat["targetAverage"])
    )

    if moyenne_actuelle is None:
        situation = "empty"
    elif ecart >= 0.25:
        situation = "ahead"
    elif ecart >= -0.75:
        situation = "close"
    else:
        situation = "behind"

    stats_par_matiere = {
        ligne["id"]: {
            "average": ligne["average"],
            "interroAvg": ligne["interroAvg"],
            "interrogations": ligne["interrogations"],
            "evalMap": ligne["evalMap"],
            "totalCount": ligne["totalCount"],
        }
        for ligne in lignes
    }

    etiquettes_barres = [
        p["name"][:9] + "." if len(p["name"]) > 9 else p["name"] for p in previsions
    ]

    return {
        "totalWeight": poids_total,
        "currentAvg": moyenne_actuelle,
        "gap": ecart,
        "nextNeededAvg": note_restante,
        "ceilingGeneralAvg": plafond_borne,
        "rescueActive": impossible,
        "suggestedRescueTarget": cible_sauvetage,
        "standing": situation,
        "cappedNames": noms_plafonnes,
        # Toutes les matieres soumises au plafond 18/20 (regle), pas seulement
        # celles dont la note requise depasse deja 18 dans le calcul courant :
        # l'interface cite cette liste complete dans le message de report.
        "cappedRuleNames": [p["name"] for p in previsions if p["cappedDevoir"]],
        "forecasts": previsions,
        "subjectRows": lignes,
        "statsParMatiere": stats_par_matiere,
        "parametres": {
            "devoirs": devoirs,
            "extras": extras,
            "variables": formules.variables_formule(etat),
        },
        "graphiques": {
            "evolution": _series_evolution(etat),
            "barres": {
                "etiquettes": etiquettes_barres,
                "reel": [round(p["average"], 2) if p["average"] is not None else 0 for p in previsions],
                "cible": [round(float(p["targetSubAvg"]), 2) for p in previsions],
                "couleurs": [(p.get("color") or {}).get("hex", "#2563eb") for p in previsions],
            },
        },
        "planification": {"streak": planification.calculer_streak(etat.get("studyPlan", {}))},
        "moteurC": moteur_c.moteur_c_disponible(),
    }
