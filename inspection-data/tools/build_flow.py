#!/usr/bin/env python3
"""Builds plan.js (window.PLAN): the Datre inspection plan (source/INS_Inspection_Flow.xlsx, limits are the plan's own)
merged with the KNUCKLE (Sona) flow chart, which adds the steps the chart shows (charge check, melt log, shake-out,
normalising / quenching / tempering with hardness, mould and core dimensions).  Stages are grouped into sections (departments)."""
import json, os
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'plan.js')
def C(id, step, fq, param, method, crit, kind, actions, **kw):
    d = dict(id=id, step=step, sample=fq, param=param, method=method, criteria=crit, kind=kind, actions=actions); d.update(kw); return d
def MAX(id, step, fq, param, method, crit, mx, unit, actions, **kw): return C(id, step, fq, param, method, crit, 'max', actions, max=mx, unit=unit, **kw)
def MIN(id, step, fq, param, method, crit, mn, unit, actions, **kw): return C(id, step, fq, param, method, crit, 'min', actions, min=mn, unit=unit, **kw)
def RNG(id, step, fq, param, method, crit, lo, hi, unit, actions, **kw): return C(id, step, fq, param, method, crit, 'range', actions, min=lo, max=hi, unit=unit, **kw)
def SP(id, step, fq, param, method, crit, unit, actions, **kw): return C(id, step, fq, param, method, crit, 'spec', actions, unit=unit, **kw)
def YN(id, step, fq, param, method, crit, actions, **kw): return C(id, step, fq, param, method, crit, 'yn', actions, **kw)
def DIM(id, step, fq, param, method, crit, actions, **kw): return C(id, step, fq, param, method, crit, 'dim', actions, **kw)
def step(id, name, checks, optional=False, sampled=False): return dict(id=id, name=name, checks=checks, optional=optional, sampled=sampled)
def stage(no, name, scope, section, steps, gate=None):
    s = dict(no=no, name=name, scope=scope, section=section, groups=[dict(name=None, steps=steps)], optional=False)
    if gate: s['gate'] = dict(question=gate[0], no=gate[1])
    return s
RECT = ['Rectification']; SAND = ['Adjust resin and catalyst %']; SANDQ = ['Increase new sand addition / Disposal of sand']; READJ = ['Re-adjust']; GATE = ['Adjust sand gate opening']
st = []
st.append(stage(1, 'Pattern & core box making', 'job', 'Pattern & core box', [
  step('1.1', 'Making of pattern layout', [DIM('1.1.1', '1.1', '1', 'Dimension', 'Contraction scale, angle protector, calipers', 'As per drawing, measured by contraction scale', ['Layout rectification'])]),
  step('1.2', 'Making of templates', [YN('1.2.1', '1.2', '1', 'Matching with layout', 'Pattern layout', 'Absolutely matched with layout', ['Rectification or remaking'])]),
  step('1.3', 'Manufacturing of pattern & core box', [DIM('1.3.1', '1.3', '1', 'Dimension', 'Pattern layout, templates, angle protector, contraction scale, caliper', 'As per drawing, measured by contraction scale', RECT),
     YN('1.3.2', '1.3', '1', 'Surface finish, coating, visual defects', 'Visual check', 'Internal standard', RECT)]),
  step('1.4', 'Match plate fitting & methoding', [DIM('1.4.1', '1.4', '1', 'Dimension', 'Scale, tape, vernier scale, calipers', 'Method drawing', RECT)])]))
st.append(stage(2, 'Sand preparation, calibration & mix testing', 'log', 'Moulding', [
  step('2.1', 'New sand (P1)', [YN('2.1.1', '2.1', 'Per incoming QAP', 'Incoming sand verified', 'Doc No. DCL/QAP/ICI', 'Per Quality Assurance Plan for critical incoming materials', ['Reject lot / return to supplier'], freq='shift'),
     SP('2.1.2', '2.1', 'Each lot received', 'Compressive strength (new sand)', 'Universal strength testing machine', 'Knuckle sheet: recorded 6.2–6.47 kg/cm² (no limit in the plan – confirm)', 'kg/cm²', ['Reject lot / return to supplier'], freq='shift', assumed=True)]),
  step('2.2', 'Reclaimed sand (P2)', [
     MAX('2.2.1', '2.2', '100 gms min at start of shift', 'Fines %', 'Sieve shaker & weighing balance', '5 % Max', 5, '%', SANDQ, freq='shift'),
     MAX('2.2.2', '2.2', '100 gms min at start of shift', 'Moisture %', 'Muffle furnace & weighing balance', '1 % Max', 1, '%', SANDQ, freq='shift'),
     MAX('2.2.3', '2.2', '100 gms once in a week', 'LOI', 'Muffle furnace & weighing balance', '3.5 Max', 3.5, '%', SANDQ, freq='weekly')]),
  step('2.3', 'Mixed sand (P3)', [
     MAX('2.3.1', '2.3', '100 gms min at start of shift', 'Fines %', 'Sieve shaker & weighing balance', '5 % Max', 5, '%', SANDQ, freq='shift'),
     MAX('2.3.2', '2.3', '100 gms min at start of shift', 'Moisture %', 'Muffle furnace & weighing balance', '1 % Max', 1, '%', SANDQ, freq='shift'),
     MAX('2.3.3', '2.3', '100 gms once in a week', 'LOI', 'Muffle furnace & weighing balance', '3 Max', 3, '%', SANDQ, freq='weekly')]),
  step('2.4', 'Resin calibration', [RNG('2.4.1', '2.4', 'Once a day min', 'Resin (% of sand wt)', 'Measuring cylinder 1000 ml', '1.8–2 % of sand wt', 1.8, 2, '% of sand wt', READJ, freq='daily')]),
  step('2.5', 'Catalyst calibration', [RNG('2.5.1', '2.5', 'Once a day min', 'Catalyst (% of resin wt)', 'Measuring cylinder 500 ml', '18–21 % of resin wt', 18, 21, '% of resin wt', READJ, freq='daily')]),
  step('2.6', 'P1 sand calibration', [RNG('2.6.1', '2.6', 'Once in three months min', 'Weight in 15 sec', 'Weighing scale', '60 to 70 kg / 15 sec', 60, 70, 'kg / 15 sec', GATE, freq='quarterly')]),
  step('2.7', 'P2 sand calibration', [RNG('2.7.1', '2.7', 'Once in three months min', 'Weight in 15 sec', 'Weighing scale', '60 to 70 kg / 15 sec', 60, 70, 'kg / 15 sec', GATE, freq='quarterly')]),
  step('2.8', 'P3 sand calibration', [RNG('2.8.1', '2.8', 'Once in three months min', 'Weight in 15 sec', 'Weighing scale', '20–25 kg of total 70–75 kg / 15 sec', 20, 25, 'kg / 15 sec', GATE, freq='quarterly')]),
  step('2.9', 'P3 reclaim sand calibration', [RNG('2.9.1', '2.9', 'Once in three months min', 'Weight in 15 sec', 'Weighing scale', '50–55 kg of total 70–75 kg / 15 sec', 50, 55, 'kg / 15 sec', GATE, freq='quarterly')]),
  step('2.10', 'Sand mix P1', [
     MIN('2.10.1', '2.10', 'Min once every shift', 'Compressive strength', 'Universal strength testing machine', '6 kg/cm² min after keeping 10 min at 150 °C', 6, 'kg/cm²', SAND, freq='shift'),
     MIN('2.10.2', '2.10', 'Min once every shift', 'Transverse strength', 'Universal strength testing machine', '3 kg/cm² min after keeping 10 min at 150 °C', 3, 'kg/cm²', SAND, freq='shift'),
     MAX('2.10.3', '2.10', 'Min once every shift', 'Impact penetration', 'Impact penetration testing machine', '2.5 mm max, measured after 1 hr of stripping', 2.5, 'mm', SAND, freq='shift')]),
  step('2.11', 'Sand mix P2', [
     MIN('2.11.1', '2.11', 'Min once every shift', 'Compressive strength', 'Universal strength testing machine', '6 kg/cm² min after keeping 10 min at 150 °C', 6, 'kg/cm²', SAND, freq='shift'),
     MIN('2.11.2', '2.11', 'Min once every shift', 'Transverse strength', 'Universal strength testing machine', '3 kg/cm² min after keeping 10 min at 150 °C', 3, 'kg/cm²', SAND, freq='shift'),
     MAX('2.11.3', '2.11', 'Min once every shift', 'Gas content', 'Core gas determinator', '10 cc/gm of sand Max', 10, 'cc/gm', SANDQ, freq='shift'),
     MAX('2.11.4', '2.11', 'Min once every shift', 'Impact penetration', 'Impact penetration testing machine', '2.6 mm max, measured after 1 hr of stripping', 2.6, 'mm', SAND, freq='shift')]),
  step('2.12', 'Sand mix P3', [
     MIN('2.12.1', '2.12', 'Min once every shift', 'Compressive strength', 'Universal strength testing machine', '6 kg/cm² min after keeping 10 min at 150 °C', 6, 'kg/cm²', SAND, freq='shift'),
     MIN('2.12.2', '2.12', 'Min once every shift', 'Transverse strength', 'Universal strength testing machine', '3 kg/cm² min after keeping 10 min at 150 °C', 3, 'kg/cm²', SAND, freq='shift'),
     MAX('2.12.3', '2.12', 'Min once every shift', 'Gas content', 'Core gas determinator', '10 cc/gm of sand Max', 10, 'cc/gm', SANDQ, freq='shift'),
     MAX('2.12.4', '2.12', 'Min once every shift', 'Impact penetration', 'Impact penetration testing machine', '2.7 mm max, measured after 1 hr of stripping', 2.7, 'mm', SAND, freq='shift')])]))
MOULD = ['Rework mould', 'Destroyed']
st.append(stage(3, 'Mould & core preparation', 'casting', 'Moulding', [
  step('3.1', 'Mould coating', [RNG('3.1.1', '3.1', 'In every batch', 'Viscosity (Baumé)', 'Baume meter', '55–65 Baumé', 55, 65, 'Baumé', ['Re-mix']),
     YN('3.1.2', '3.1', '1', 'Area covered, surface finish & peel off', 'Visual', 'Desired surface covered, smooth surface finish, no peel off after heat', ['Repainting'])]),
  step('3.2', 'Mould & core hardness', [MIN('3.2.1', '3.2', '10 % min (chart: every mould before closing)', 'Scratch hardness', 'Scratch hardness tester', 'Hardness 50 min', 50, 'scratch hardness', ['Destroyed'])]),
  step('3.3', 'Mould & core setting', [YN('3.3.1', '3.3', '1', 'Only good mould / core used', 'Visual', 'Mould & core properly cleaned; no damage / loose particles', ['Repaired'])]),
  step('3.4', 'Closing', [YN('3.4.1', '3.4', '1', 'Closing condition', 'Visual', 'No loose sand, no gap, all vents clear, closing pin fitted', ['Re-close after repair / destroyed'])]),
  step('3.5', 'Mould and core dimensions', [DIM('3.5.1', '3.5', 'First-off + every 10th mould; 100 % for critical dimensions', 'Dimension and core fit', 'Gauges, measuring instruments', 'Within drawing tolerance', MOULD)], sampled=True)],
  gate=('Moulding OK?', 'Rework or reject the mould, retest and record, fix the cause')))
st.append(stage(4, 'Melting & pouring', 'heat', 'Melting & pouring', [
  step('4.5', 'Charge check', [YN('4.5.1', '4.5', 'Every heat (100 %)', 'Grade and weight as per charge chart', 'Weighing, visual', 'Grade and weight as charge chart; no wet or oily scrap', ['Correct the charge', 'Reject heat'])]),
  step('4.6', 'Melt log', [YN('4.6.1', '4.6', 'Every heat (100 %)', 'Deoxidation (Al) as per melt practice; melt log kept', 'Melt log', 'Deoxidation as per melt practice; record kept', ['Correct melt and re-record'])]),
  step('4.1', 'Melting process', [C('4.1.1', '4.1', 'Each bath', 'All elements as per specification', 'Online spectrometer', 'As per drawing / standard specification', 'chem', ['Addition of ferro alloys', 'Pig the melt'])]),
  step('4.2', 'Final chemical composition (ladle sample)', [C('4.2.1', '4.2', 'Each heat (100 %); re-sample after any correction', 'All elements as per specification', 'Online spectrometer', 'As per drawing / standard specification. Knuckle limits (Heat → Chemistry & mechanical limits) are the ranges recorded on the Sona sheet – confirm vs grade spec', 'chem', ['Correct melt (alloy adjust) and re-sample', 'Hold heat', 'Reject all castings poured'])]),
  step('4.3', 'Tapping', [SP('4.3.1', '4.3', 'Before tapping', 'Tapping temperature', 'Immersion pyrometer', 'As per method plan Doc No. DCL/MTD/01', '°C', ['Adjust temperature'])]),
  step('4.4', 'Pouring', [SP('4.4.1', '4.4', 'From ladle during first mould pouring of each heat', 'Pouring temperature', 'Immersion pyrometer', 'As per method plan Doc No. DCL/MTD/01', '°C', ['Wait (if high)', 'Back to furnace (if low)']),
     YN('4.4.2', '4.4', 'Every heat (100 %)', 'Heat code on every mould', 'Visual', 'Heat code marked on every mould', ['Mark and verify'])]),
  step('4.7', 'Shake-out time from pouring', [SP('4.7.1', '4.7', 'Every heat (100 %)', 'Shake-out time from pouring', 'Clock record', 'Knuckle sheet: recorded 28–30 h; not before minimum time', 'h', ['Review with process owner', 'Reject heat'], assumed=True)])],
  gate=('Chemistry in spec?', 'Correct melt (alloy adjust) and re-sample, or hold / reject the heat')))
st.append(stage(5, 'Shot blasting & fettling', 'casting', 'Fettling', [
  step('5.3', 'Cut risers / gates, grind', [YN('5.3.1', '5.3', 'Every casting', 'Gouges, undercuts, riser stubs', 'Visual', 'No gouges or undercuts; riser stubs within drawing', ['Re-grind and re-inspect', 'Reject'])]),
  step('5.1', 'Shot blasting', [YN('5.1.1', '5.1', '1', 'Surface finish & casting defect', 'Visual', 'As per material specification', ['Re-shot blasting', 'Salvaging', 'Reject'])]),
  step('5.2', 'Fettling', [DIM('5.2.1', '5.2', '1', 'Critical dimensions', 'Scale / tape / vernier / gauge', 'As per drawing', ['Salvaging', 'Reject']),
     YN('5.2.2', '5.2', '1', 'D.P. test', 'DP test kit', 'No surface crack', ['Salvaging', 'Reject'])])]))
HT = ['Re-normalise / re-temper (max 2 times) and retest', 'Reject']
st.append(stage(6, 'Heat treatment', 'heat', 'Heat treatment', [
  step('6.2', 'Furnace load check', [YN('6.2.1', '6.2', 'Every load', 'Heat code, quantity and load chart; thermocouple and calibration valid', 'Load chart, calibration certificate', 'Heat code, qty and load chart match; thermocouple and calibration valid', ['Correct the load and recheck'])]),
  step('6.3', 'Normalising', [
     RNG('6.3.1', '6.3', 'Every load; chart review each cycle', 'Normalising temperature', 'Furnace chart', 'Knuckle cycle (sheet): 920 °C ±10 °C', 910, 930, '°C', HT, assumed=True),
     SP('6.3.2', '6.3', 'Every load; chart review each cycle', 'Ramp', 'Furnace chart', 'Knuckle cycle (sheet): 100 °C/h', '°C/h', HT, assumed=True),
     MIN('6.3.3', '6.3', 'Every load; chart review each cycle', 'Soaking time', 'Furnace chart', 'Knuckle cycle (sheet): soak 4 h', 4, 'h', HT, assumed=True)]),
  step('6.4', 'Hardness after normalising', [SP('6.4.1', '6.4', '1 test piece per heat per load (min)', 'Hardness after normalising', 'Brinell hardness tester', 'Per grade spec (sheet column; not recorded for these heats)', 'HB', HT)]),
  step('6.5', 'Quenching', [
     SP('6.5.1', '6.5', 'Every load', 'Water temperature before dipping', 'Thermometer', 'Per approved cycle', '°C', HT), SP('6.5.2', '6.5', 'Every load', 'Furnace temperature', 'Furnace chart', 'Per approved cycle', '°C', HT),
     SP('6.5.3', '6.5', 'Every load', 'Material temperature', 'Pyrometer', 'Per approved cycle', '°C', HT), SP('6.5.4', '6.5', 'Every load', 'Immersion time', 'Stop watch', 'Per approved cycle', 'min', HT),
     SP('6.5.5', '6.5', 'Every load', 'Agitators running (no.) and RPM', 'Visual / tachometer', 'Per approved cycle', 'RPM', HT), SP('6.5.6', '6.5', 'Every load', 'Water temperature after dipping', 'Thermometer', 'Per approved cycle', '°C', HT)]),
  step('6.6', 'Hardness after quenching', [SP('6.6.1', '6.6', '1 test piece per heat per load (min)', 'Hardness after quenching', 'Brinell hardness tester', 'Per grade / customer spec', 'HB', HT)]),
  step('6.7', 'Tempering', [SP('6.7.1', '6.7', 'Every load; chart review each cycle', 'Tempering temperature', 'Furnace chart', 'Per approved cycle', '°C', HT), SP('6.7.2', '6.7', 'Every load; chart review each cycle', 'Ramp', 'Furnace chart', 'Per approved cycle', '°C/h', HT), SP('6.7.3', '6.7', 'Every load; chart review each cycle', 'Soaking time', 'Furnace chart', 'Per approved cycle', 'h', HT)]),
  step('6.8', 'Hardness after tempering', [SP('6.8.1', '6.8', '1 test piece per heat per load (min); more on large loads', 'Hardness after tempering', 'Brinell hardness tester', 'Per drawing / customer spec', 'HB', HT)]),
  step('6.1', 'Heat cycle record', [YN('6.1.1', '6.1', '1', 'Heat cycle', 'Thermocouple, indicator, recorder', 'As per method plan Doc No. DCL/MTD/01', ['Re-heat treatment', 'Reject'])])],
  gate=('Hardness in spec?', 'Re-normalise / re-temper (max 2 times), then retest – else reject')))
MECH = ['Retest with 2 more bars (both must pass)', 'Rejected & returned to re-heat treatment', 'Reject heat']
st.append(stage(7, 'Mechanical & metallurgical testing', 'heat', 'Mechanical tests', [
  step('7.1', 'Tensile test', [C('7.1.1', '7.1', 'One sample per heat', 'UTS, YS, E%, RA%, Impact', 'Universal testing machine, impact tester, vernier caliper, micrometer', 'As per ASTM A370 MT:CBC:001', 'mech', MECH)]),
  step('7.2', 'Microstructure', [YN('7.2.1', '7.2', 'One sample per heat', 'Microstructure & hardness of test lug', 'Microscope', 'As per IS: or as per customer specification / QAP', MECH)], optional=True),
  step('7.3', 'Hardness', [SP('7.3.1', '7.3', '10 % per heat / as per customer requirement', 'Hardness', 'Hardness testing machine', 'As per drawing / standard specification', 'HBW', MECH)], optional=True, sampled=True),
  step('7.4', 'Impact test', [SP('7.4.1', '7.4', "As per customer's QAP (chart: 3 specimens per heat per HT load)", 'Impact strength', 'Impact tester', 'Charpy V-notch Type A as per ASTM A370; chart: average at or above spec, no single value below 70 %', 'J', ['Re-heat treatment', 'Retest with 2 more bars'])], optional=True)],
  gate=('Tests pass?', 'Retest with 2 more bars (both must pass) – else re-heat-treat or reject the heat')))
FIN = ['Repair (weld), re-heat-treat and re-inspect', 'Salvaging', 'Rejected & remelted']
st.append(stage(8, 'Non-destructive testing (NDT)', 'casting', 'Finished casting', [
  step('8.1', 'D.P. test', [YN('8.1.1', '8.1', 'As per PO / QAP requirement', 'Surface defects', 'DP testing kit', 'As per IS: or as per PO/QAP', ['Salvaging', 'Reject'])], optional=True),
  step('8.2', 'Ultrasonic testing', [YN('8.2.1', '8.2', 'As per PO / QAP requirement', 'Internal flaw of casting', 'Ultrasonic testing machine', 'As per IS: or as per PO/QAP', ['Rejected & remelted'])], optional=True),
  step('8.3', 'Radiography', [YN('8.3.1', '8.3', 'As per PO / QAP requirement', 'Internal flaw of casting', 'Radiography camera', 'As per ASTM E466 Level II or as per PO/QAP', ['Rejected & remelted'])], optional=True),
  step('8.4', 'Magnetic particle test', [YN('8.4.1', '8.4', '100 % where applicable', 'Sub-surface crack', 'MPI tester', 'To be confirmed (chart: no linear indications beyond customer acceptance level)', ['Salvaging', 'Reject'], tbc=True)], optional=True)]))
st.append(stage(9, 'Machining (if applicable)', 'casting', 'Finished casting', [
  step('9.1', 'After machining', [DIM('9.1.1', '9.1', '1', 'Machined dimensions', 'Scale / vernier / micrometer', 'To be confirmed', ['Re-machined', 'Reject'], tbc=True)], optional=True)]))
st.append(stage(10, 'Final inspection & packing', 'casting', 'Finished casting', [
  step('10.1', 'Final inspection', [YN('10.1.1', '10.1', '1 (visual 100 %)', 'Visual inspection', 'Visual', 'As per drawing and surface standard', ['Rejected & returned for melting']),
     DIM('10.1.2', '10.1', '1 (100 % critical)', 'Specified dimensions as per drawing & spec.', 'Inspection gauge, measuring instruments', 'As per drawing', ['Rejected & returned for melting'])]),
  step('10.2', 'Packing', [YN('10.2.1', '10.2', '1', '1 pc in each bag / wooden box (heat wise)', 'Poly bag / wooden box', 'As per specification / PO', ['Re-packing'])])],
  gate=('All OK?', 'Repair (weld), then re-heat-treat and re-inspect – or scrap. If OK: ACCEPTED – stamp, record, release; update the heat-wise sheet')))
for s_ in st:
    for g in s_['groups']:
        for sp in g['steps']:
            for c in sp['checks']:
                c['actions'] = [a[:1].upper() + a[1:] for a in c['actions']]; c['action'] = ' / '.join(c['actions'])
plan = dict(company='DATRE CORPORATION LIMITED', title='Casting Process Flow – Inspection Plan (with knuckle flow chart)', stages=st)
open(OUT, 'w').write('/* Generated by tools/build_flow.py from the inspection plan xlsx + knuckle flow chart - do not edit by hand */\nwindow.PLAN = ' + json.dumps(plan, ensure_ascii=False, indent=1) + ';\n')
print(len(st), 'stages', sum(len(sp['checks']) for s in st for g in s['groups'] for sp in g['steps']), 'checks')
