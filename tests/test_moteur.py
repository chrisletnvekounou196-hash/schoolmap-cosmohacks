"""Tests du moteur de calcul SchoolMap (aucune dépendance externe)."""

import copy
import unittest

from app import analyse, etat as etat_module
from app import actions, formules


ID_MATHS = "matiere_maths"
ID_EPS = "matiere_eps"


def etat_avec_notes(notes_par_matiere):
    """État de test déterministe : 2 matières, notes en période T1."""
    et = etat_module.etat_vierge()
    et["setupDone"] = True
    et["subjects"] = [
        {"id": ID_MATHS, "name": "Mathematiques", "weight": 4},
        {"id": ID_EPS, "name": "EPS", "weight": 1},
    ]
    et["selectedSubjectId"] = ID_MATHS
    compteur = 0
    for matiere, notes in notes_par_matiere.items():
        for type_epreuve, valeur in notes:
            compteur += 1
            et["grades"].append({
                "id": f"g{compteur}",
                "subjectId": matiere,
                "type": type_epreuve,
                "value": valeur,
                "periode": "T1",
            })
    return et


class TestFormulesDefaut(unittest.TestCase):
    def test_formule_defaut_evaluee(self):
        tokens = formules.formule_defaut_tokens()
        carte = {
            "interro": {"value": 12},
            "devoir1": {"value": 14},
            "devoir2": {"value": 16},
        }
        resultat = formules.calculer_formule(tokens, carte, {})
        self.assertAlmostEqual(resultat, (12 + 14 + 16) / 3)

    def test_formule_ponderee_evaluee(self):
        tokens = formules.formule_ponderee_tokens()
        carte = {
            "interro": {"value": 10},
            "devoir1": {"value": 10},
            "devoir2": {"value": 10},
            "examen": {"value": 15},
        }
        resultat = formules.calculer_formule(tokens, carte, {})
        self.assertAlmostEqual(resultat, 10 * 0.6 + 15 * 0.4)

    def test_note_manquante_leve_une_erreur(self):
        tokens = formules.formule_defaut_tokens()
        carte = {"interro": {"value": 12}, "devoir1": {"value": None},
                 "devoir2": {"value": 16}}
        with self.assertRaises(ValueError):
            formules.calculer_formule(tokens, carte, {})

    def test_type_de_formule(self):
        self.assertEqual(
            formules.type_de_formule(formules.formule_defaut_tokens()), "default")
        self.assertEqual(
            formules.type_de_formule(formules.formule_ponderee_tokens()), "weighted")
        self.assertEqual(
            formules.type_de_formule(formules.formule_depart_personnalisee()), "custom")


class TestAnalyse(unittest.TestCase):
    def test_moyennes_matiere_et_generale(self):
        maths_id = ID_MATHS
        eps_id = ID_EPS
        et = etat_avec_notes({
            maths_id: [("interro", 12), ("interro", 14),
                       ("devoir1", 13), ("devoir2", 15)],
            eps_id: [("interro", 18), ("devoir1", 16), ("devoir2", 20)],
        })
        resultat = analyse.analyser_etat(et)
        self.assertAlmostEqual(
            resultat["statsParMatiere"][maths_id]["average"],
            (13 + 13 + 15) / 3)
        self.assertAlmostEqual(
            resultat["statsParMatiere"][eps_id]["average"],
            (18 + 16 + 20) / 3)
        moyenne_generale = (((13 + 13 + 15) / 3) * 4 + ((18 + 16 + 20) / 3) * 1) / 5
        self.assertAlmostEqual(resultat["moyenneGenerale"], moyenne_generale)

    def test_valeur_coefficientee(self):
        maths_id = ID_MATHS
        et = etat_avec_notes({
            maths_id: [("interro", 10), ("devoir1", 10), ("devoir2", 10)],
        })
        st = analyse.statistiques_matiere(et, maths_id)
        self.assertAlmostEqual(st["average"], 10)
        self.assertAlmostEqual(st["valeurCoefficientee"], 40)

    def test_notes_autre_periode_ignorees(self):
        maths_id = ID_MATHS
        et = etat_avec_notes({
            maths_id: [("interro", 10), ("devoir1", 10), ("devoir2", 10)],
        })
        for note in et["grades"]:
            note["periode"] = "T2"
        resultat = analyse.analyser_etat(et)
        self.assertIsNone(resultat["statsParMatiere"][maths_id]["average"])
        self.assertIsNone(resultat["moyenneGenerale"])

    def test_apercu_ne_modifie_pas_l_etat(self):
        maths_id = ID_MATHS
        et = etat_avec_notes({
            maths_id: [("interro", 10), ("devoir1", 10), ("devoir2", 10),
                       ("examen", 20)],
        })
        avant = copy.deepcopy(et["formulaTokens"])
        apercu = analyse.analyser_etat(
            et, tokens=formules.formule_ponderee_tokens())
        self.assertEqual(et["formulaTokens"], avant)
        self.assertAlmostEqual(
            apercu["statsParMatiere"][maths_id]["average"], 10 * 0.6 + 20 * 0.4)


class TestPeriodes(unittest.TestCase):
    def test_conversion_trimestre_semestre(self):
        self.assertEqual(formules.convertir_periode("T1", "semestre"), "S1")
        self.assertEqual(formules.convertir_periode("T2", "semestre"), "S1")
        self.assertEqual(formules.convertir_periode("T3", "semestre"), "S2")
        self.assertEqual(formules.convertir_periode("S1", "trimestre"), "T1")
        self.assertEqual(formules.convertir_periode("S2", "trimestre"), "T3")

    def test_changer_organisation_conserve_les_notes(self):
        et = etat_module.etat_vierge()
        actions.appliquer_action(et, "choisir-organisation",
                                 {"organisation": "semestre"})
        self.assertEqual(et["organisation"], "semestre")
        self.assertEqual(et["periodeActive"], "S1")


class TestFormuleEquilibree(unittest.TestCase):
    def test_avec_trois_devoirs(self):
        tokens, utilisable = formules.construire_formule_equilibree(
            ["interro", "devoir1", "devoir2", "devoir3"])
        self.assertTrue(utilisable)
        carte = {
            "interro": {"value": 0},
            "devoir1": {"value": 6},
            "devoir2": {"value": 12},
            "devoir3": {"value": 18},
        }
        self.assertAlmostEqual(formules.calculer_formule(tokens, carte, {}), 12)

    def test_variables_detectees(self):
        tokens = formules.formule_defaut_tokens()
        self.assertEqual(formules.variables_detectees(tokens),
                         ["interro", "devoir1", "devoir2"])


class TestNotes(unittest.TestCase):
    def test_remplacement_note_unique(self):
        et = etat_module.etat_vierge()
        maths_id = et["subjects"][0]["id"]
        etat_module.inserer_ou_remplacer_note(et, maths_id, "devoir1", 12)
        etat_module.inserer_ou_remplacer_note(et, maths_id, "devoir1", 15)
        devoirs = [g for g in et["grades"] if g["type"] == "devoir1"]
        self.assertEqual(len(devoirs), 1)
        self.assertEqual(devoirs[0]["value"], 15)

    def test_interrogations_s_empilent(self):
        et = etat_module.etat_vierge()
        maths_id = et["subjects"][0]["id"]
        etat_module.inserer_ou_remplacer_note(et, maths_id, "interro", 12)
        etat_module.inserer_ou_remplacer_note(et, maths_id, "interro", 15)
        self.assertEqual(len(et["grades"]), 2)


if __name__ == "__main__":
    unittest.main()
