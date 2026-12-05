"""Clean import bridge so app.py can import from 04_decision_simulator.py."""
from __future__ import annotations

import importlib.util
from pathlib import Path

_sim_path = Path(__file__).resolve().parent / "04_decision_simulator.py"
_spec = importlib.util.spec_from_file_location("decision_simulator", _sim_path)
_mod = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(_mod)

CustomFormationPredictor = _mod.CustomFormationPredictor
agency_competitor_mean_skd = _mod.agency_competitor_mean_skd
exact_prob_pass_skd_3x = _mod.exact_prob_pass_skd_3x
score_units_for_user = _mod.score_units_for_user
simulate_final_pass_prob = _mod.simulate_final_pass_prob
