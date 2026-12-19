"""Tests du backend : parseur Python, noyau C, analyse complete, actions."""
import copy
import datetime
import json
import tempfile
import unittest
from pathlib import Path
from unittest import mock

from app import actions, analyse, etat, moteur_c


class TestParseur(unittest.TestCase):
    def test_evaluation_python(self):
        self.assertEqual(moteur_c.evaluer_chaine_python("((12+14)/2+15)/2"), 14.0)
        self.assertEqual(moteur_c.evaluer_chaine_python("2 + 3 * 4"), 14.0)
        self.assertEqual(moteur_c.evaluer_chaine_python("@*0.4 + 6", inconnue=15.0), 12.0)

    def test_expressions_invalides(self):
        self.assertIsNone(moteur_c.evaluer_chaine_python("2 +"))
        self.assertIsNone(moteur_c.evaluer_chaine_python("12a3"))
        self.assertIsNone(moteur_c.evaluer_chaine_python("(2+3"))
        self.assertIsNone(moteur_c.evaluer_chaine_python("4/0"))

    def test_c_et_python_concordent(self):
        if not moteur_c.moteur_c_disponible():
            self.skipTest("moteur C absent (ni DLL ni executable)")
        for expression in ("((12+14)/2+15)/2", "2 + 3 * 4", "@*0.4 + 10*0.6"):
            self.assertAlmostEqual(
                moteur_c.evaluer_chaine(expression, inconnue=15.0),
                moteur_c.evaluer_chaine_python(expression, inconnue=15.0),
                places=9,
            )


class TestFormules(unittest.TestCase):
    def test_cas_defaut(self):
        etat_defaut = etat.etat_par_defaut()
        jetons = etat_defaut["formulaTokens"]
        self.assertEqual(
            moteur_c.evaluer_formule(jetons, {"interro": 12, "devoir1": 14}, etat_defaut), 13.0
        )
        self.assertEqual(
            moteur_c.evaluer_formule(
                jetons, {"interro": 12, "devoir1": 14, "devoir2": 15}, etat_defaut
            ),
            14.0,
        )
        self.assertEqual(
            moteur_c.evaluer_formule(jetons, {"interro": None}, etat_defaut), None
        )

    def test_resoudre_note(self):
        etat_defaut = etat.etat_par_defaut()
        # Une formule personnalisee sauvegardee : isCustomFormula=True
        # (sinon le cas special "defaut" de l'original s'appliquerait).
        etat_defaut["isCustomFormula"] = True
        jetons = [
            {"type": "var", "value": "interro"},
            {"type": "op", "value": "×"},
            {"type": "num", "value": 0.4},
            {"type": "op", "value": "+"},
            {"type": "num", "value": 6},
        ]
        resultat = moteur_c.resoudre_note(jetons, {"interro": None}, ["interro"], 12.0, etat_defaut)
        self.assertAlmostEqual(resultat, 15.0, places=6)


class TestAnalyseExemple(unittest.TestCase):
    def setUp(self):
        self.etat = etat.etat_exemple()
        self.analyse = analyse.analyser(self.etat)

    def test_moyenne_exemple(self):
        # Meme valeur que la version JS de reference : 13.82
        self.assertEqual(round(self.analyse["currentAvg"], 2), 13.82)

    def test_previsions(self):
        self.assertEqual(len(self.analyse["forecasts"]), 8)
        francais = next(p for p in self.analyse["forecasts"] if p["name"] == "Francais")
        self.assertTrue(francais["cappedDevoir"])
        self.assertLessEqual(self.analyse["ceilingGeneralAvg"], 20.0)

    def test_matieres_soumises_au_plafond(self):
        # La regle 18/20 concerne Francais, Histoire-Geographie, Philosophie
        # et EPS, meme si une seule d'entre elles depasse 18 dans ce calcul.
        self.assertEqual(
            set(self.analyse["cappedRuleNames"]),
            {"Francais", "Histoire-Geographie", "Philosophie", "EPS"},
        )

    def test_notes_isolees_par_periode(self):
        # Les notes de l'exemple (sans periode) comptent en T1 par defaut...
        self.assertIsNotNone(self.analyse["currentAvg"])
        # ...mais plus rien en T2 : les notes de T1 y sont conservees, pas comptees.
        etat_t2 = copy.deepcopy(self.etat)
        etat_t2["periodeActive"] = "T2"
        analyse_t2 = analyse.analyser(etat_t2)
        self.assertIsNone(analyse_t2["currentAvg"])

    def test_parametres(self):
        self.assertEqual(self.analyse["parametres"]["devoirs"], ["devoir1", "devoir2"])
        self.assertEqual(self.analyse["parametres"]["extras"], [])


class TestActions(unittest.TestCase):
    def test_ajout_et_remplacement_note(self):
        etat_test = etat.etat_exemple()
        actions.executer(
            etat_test,
            "note_upsert",
            {"subjectId": "sub_math", "type": "interro", "value": 17.5},
        )
        self.assertEqual(len(etat_test["grades"]), 13)

        bilan = actions.executer(
            etat_test,
            "note_upsert",
            {"subjectId": "sub_math", "type": "devoir1", "value": 18},
        )
        self.assertEqual(len(etat_test["grades"]), 13)
        self.assertIn("mis a jour", bilan["message"])

    def test_exemple_puis_restauration(self):
        # Charger l'exemple sauvegarde l'etat courant ; on peut le restaurer.
        etat_test = etat.etat_exemple()
        etat_test["targetAverage"] = 9.5
        etat_test["grades"] = [{**etat_test["grades"][0], "id": "g_test"}]
        with tempfile.TemporaryDirectory() as dossier_tmp:
            sauvegarde = Path(dossier_tmp) / "sauvegarde.json"
            with mock.patch.object(etat, "CHEMIN_SAUVEGARDE", sauvegarde):
                actions.executer(etat_test, "charger_exemple", {})
                self.assertEqual(etat_test["targetAverage"], 14.5)
                self.assertTrue(sauvegarde.is_file())

                actions.executer(etat_test, "restaurer_sauvegarde", {})
                self.assertEqual(etat_test["targetAverage"], 9.5)
                self.assertFalse(sauvegarde.is_file())

                with self.assertRaises(actions.ErreurAction):
                    actions.executer(etat_test, "restaurer_sauvegarde", {})

    def test_changer_organisation_convertit_les_periodes(self):
        etat_test = etat.etat_exemple()
        etat_test["grades"].append(
            {"id": "g_t2", "subjectId": "sub_math", "type": "devoir2", "value": 12, "periode": "T2"}
        )
        actions.executer(etat_test, "definir_organisation", {"organisation": "semestre"})
        self.assertEqual(etat_test["organisation"], "semestre")
        self.assertEqual(etat_test["periodeActive"], "S1")
        self.assertTrue(all(g["periode"] == "S1" for g in etat_test["grades"]))

        actions.executer(etat_test, "definir_periode", {"periode": "S2"})
        self.assertEqual(etat_test["periodeActive"], "S2")
        with self.assertRaises(actions.ErreurAction):
            actions.executer(etat_test, "definir_periode", {"periode": "T3"})

    def test_note_upsert_distincte_par_periode(self):
        etat_test = etat.etat_par_defaut()
        actions.executer(
            etat_test, "note_upsert",
            {"subjectId": "sub_math", "type": "devoir1", "value": 10},
        )
        actions.executer(etat_test, "definir_periode", {"periode": "T2"})
        actions.executer(
            etat_test, "note_upsert",
            {"subjectId": "sub_math", "type": "devoir1", "value": 18},
        )
        # Meme epreuve, deux periodes : deux notes distinctes conservees.
        self.assertEqual(len(etat_test["grades"]), 2)
        analyse_t2 = analyse.analyser(etat_test)
        self.assertEqual(
            analyse_t2["statsParMatiere"]["sub_math"]["evalMap"]["devoir1"]["value"], 18
        )
        etat_test["periodeActive"] = "T1"
        analyse_t1 = analyse.analyser(etat_test)
        self.assertEqual(
            analyse_t1["statsParMatiere"]["sub_math"]["evalMap"]["devoir1"]["value"], 10
        )

    def test_sessions_isolees(self):
        # Chaque visiteur a son fichier : la premiere session herite de
        # l'ancien etat.json, les suivantes repartent de l'etat par defaut.
        with tempfile.TemporaryDirectory() as dossier_tmp:
            racine = Path(dossier_tmp)
            legacy = racine / "etat.json"
            sessions = racine / "sessions"
            etat_legacy = etat.etat_par_defaut()
            etat_legacy["targetAverage"] = 9.5
            legacy.write_text(json.dumps(etat_legacy), encoding="utf-8")
            with mock.patch.object(etat, "CHEMIN_ETAT", legacy), mock.patch.object(
                etat, "CHEMIN_SESSIONS", sessions
            ):
                session_a = "a" * 32
                session_b = "b" * 32
                etat_a = etat.charger_etat_session(session_a)
                self.assertEqual(etat_a["targetAverage"], 9.5)
                etat_a["targetAverage"] = 11.0
                etat.sauvegarder_etat_session(etat_a, session_a)

                self.assertEqual(etat.charger_etat_session(session_b)["targetAverage"], 14.5)
                self.assertEqual(etat.charger_etat_session(session_a)["targetAverage"], 11.0)

    def test_sauvegarde_par_session(self):
        # La sauvegarde avant exemple d'une session n'est pas restaurable
        # depuis une autre session.
        with tempfile.TemporaryDirectory() as dossier_tmp:
            sessions = Path(dossier_tmp) / "sessions"
            with mock.patch.object(etat, "CHEMIN_SESSIONS", sessions):
                etat_test = etat.etat_exemple()
                etat_test["targetAverage"] = 9.5
                etat_test["grades"] = [{**etat_test["grades"][0], "id": "g_test"}]
                actions.executer(
                    etat_test, "charger_exemple", {}, session_id="a" * 32
                )
                self.assertTrue((sessions / ("a" * 32 + ".sauvegarde.json")).is_file())
                self.assertIsNone(etat.charger_sauvegarde("b" * 32))
                with self.assertRaises(actions.ErreurAction):
                    actions.executer(
                        etat_test, "restaurer_sauvegarde", {}, session_id="b" * 32
                    )

    def test_generation_semaine(self):
        etat_test = etat.etat_exemple()
        bilan = actions.executer(
            etat_test,
            "generer_semaine",
            {"date": datetime.date.today().isoformat()},
        )
        total = sum(len(taches) for taches in etat_test["studyPlan"].values())
        self.assertGreater(total, 0)
        self.assertIn("dateSelectionnee", bilan["extra"])

    def test_whatif(self):
        etat_test = etat.etat_exemple()
        analyse_test = analyse.analyser(etat_test)
        simulations, _actuels = actions.simulations_initiales(etat_test, analyse_test)
        self.assertEqual(simulations["sub_math"]["interro"], 15.0)
        scores = actions.evaluer_simulations(etat_test, simulations)
        self.assertEqual(len(scores["scores"]), 8)


if __name__ == "__main__":
    unittest.main(verbosity=2)
