"""Generate a matched pair of illustrative Primavera P6 XER programmes (baseline and update)
for demonstrating the As-Planned v As-Built (P6 XER) tool.

Fictional project: Northern Arterial Road Upgrade - Stage 2.
Baseline NAR2-BL01 (data date 3 Feb 2025); Update NAR2-U14 (data date set below).
Dates are produced by a forward and backward pass over working-day calendars, so float,
critical flags and relationships are internally consistent.
"""
import datetime as dt, random, sys
from collections import defaultdict

random.seed(7)
D = dt.date
def o(d): return d.toordinal()
def fromo(n): return D.fromordinal(n)

# ---------------------------------------------------------------- calendars
VIC = [D(2025,1,1),D(2025,1,27),D(2025,3,10),D(2025,4,18),D(2025,4,19),D(2025,4,21),D(2025,4,25),D(2025,6,9),
       D(2025,9,26),D(2025,11,4),D(2025,12,25),D(2025,12,26),D(2026,1,1),D(2026,1,26),D(2026,3,9),D(2026,4,3),
       D(2026,4,4),D(2026,4,6),D(2026,6,8),D(2026,9,25),D(2026,11,3),D(2026,12,25),D(2026,12,28)]
SHUT = [D(2025,12,22)+dt.timedelta(i) for i in range(19)]  # Christmas shutdown 22 Dec 2025 - 9 Jan 2026
class Cal:
    def __init__(s, cid, name, days, hols):  # days: python weekday numbers Mon=0
        s.id, s.name, s.days, s.hols = cid, name, set(days), set(o(h) for h in hols)
    def work(s, n): return fromo(n).weekday() in s.days and n not in s.hols
    def nxt(s, n):
        while not s.work(n): n += 1
        return n
    def prv(s, n):
        while not s.work(n): n -= 1
        return n
    def add(s, n, k):  # k working days after working day n (k may be negative)
        n = s.nxt(n) if k >= 0 else s.prv(n)
        step = 1 if k >= 0 else -1
        for _ in range(abs(k)):
            n += step
            while not s.work(n): n += step
        return n
    def count(s, a, b):  # working days in [a, b)
        if b == a: return 0
        if b < a: return -s.count(b, a)
        return sum(1 for n in range(a, b) if s.work(n))
    def xer(s):
        p6 = [(6,1),(0,2),(1,3),(2,4),(3,5),(4,6),(5,7)]  # python weekday -> P6 day number (1=Sun)
        dow = ''.join(f"    (0||{p}()(\n      (0||0(s|07:00|f|15:00)())))\n" if w in s.days else f"    (0||{p}()())\n" for w,p in sorted(p6, key=lambda x: x[1]))
        exc = ''.join(f"    (0||{i}(d|{n - o(D(1899,12,30))})())\n" for i, n in enumerate(sorted(s.hols)))
        return ("(0||CalendarData()(\n  (0||DaysOfWeek()(\n" + dow + "  ))\n  (0||VIEW(ShowTotal|Y)())\n  (0||Exceptions()(\n" + exc + "  ))))").replace('\n', '\x7f\x7f')

C5 = Cal('1', '5 Day x 8h (VIC public holidays, Christmas shutdown)', [0,1,2,3,4], VIC + SHUT)
C6 = Cal('2', '6 Day x 8h Earthworks (VIC public holidays, Christmas shutdown)', [0,1,2,3,4,5], VIC + SHUT)
C7 = Cal('3', '7 Day (curing and testing)', [0,1,2,3,4,5,6], [])
CALS = {'5': C5, '6': C6, '7': C7}

# ---------------------------------------------------------------- network definition
SECS = list('ABCDEFGH')
SECNAME = {'A':'Section A (Ch 0-1200)','B':'Section B (Ch 1200-2300)','C':'Section C (Ch 2300-3400, Merri Creek)','D':'Section D (Ch 3400-4600)',
           'E':'Section E (Ch 4600-5600)','F':'Section F (Ch 5600-6500, rail corridor)','G':'Section G (Ch 6500-7600)','H':'Section H (Ch 7600-8800)'}
W = []   # (code, short, name, parent)
A = {}   # id -> dict(name, wbs, cal, dur, type)
L = []   # (pred, succ, type, lag)
def wbs(code, short, name, parent): W.append((code, short, name, parent))
def act(i, name, w, cal, dur, typ='TT_Task'): A[i] = dict(name=name, wbs=w, cal=cal, dur=dur, typ=typ)
def ms(i, name, w, finish=False): act(i, name, w, '5', 0, 'TT_FinMile' if finish else 'TT_Mile')
def lk(p, s, typ='FS', lag=0): L.append((p, s, typ, lag))

wbs('ROOT', 'NAR2', 'Northern Arterial Road Upgrade - Stage 2', None)
wbs('MS', 'MS', 'Key dates and milestones', 'ROOT')
wbs('PRE', 'PRE', 'Pre-construction', 'ROOT'); wbs('PRE.DES', 'DES', 'Design', 'PRE'); wbs('PRE.APP', 'APP', 'Approvals and permits', 'PRE'); wbs('PRE.PRO', 'PRO', 'Procurement', 'PRE')
wbs('SE', 'SE', 'Site establishment', 'ROOT')
wbs('TM', 'TM', 'Traffic management and staging', 'ROOT')
wbs('SV', 'SV', 'Services relocation', 'ROOT'); [wbs('SV.'+k, k, n, 'SV') for k, n in [('POW','Power'),('WAT','Water'),('TEL','Telecommunications'),('GAS','Gas')]]
wbs('RD', 'RD', 'Roadworks by section', 'ROOT')
for s in SECS:
    wbs(f'RD.S{s}', f'S{s}', SECNAME[s], 'RD')
    for k, n in [('EW','Earthworks'),('DR','Drainage'),('PV','Pavements'),('FN','Road furniture and lighting'),('LS','Landscaping')]:
        wbs(f'RD.S{s}.{k}', k, n, f'RD.S{s}')
wbs('ST', 'ST', 'Structures', 'ROOT')
for b, n in [('B1','Bridge 1 - Merri Creek bridge'),('B2','Bridge 2 - Rail overpass')]:
    wbs(f'ST.{b}', b, n, 'ST')
    for k, kn in [('FDN','Foundations'),('SUB','Substructure'),('SUP','Superstructure')]: wbs(f'ST.{b}.{k}', k, kn, f'ST.{b}')
wbs('ST.UP', 'UP', 'Pedestrian underpass (Ch 4100)', 'ST')
wbs('ST.RW', 'RW', 'Retaining walls', 'ST')
wbs('ST.NW', 'NW', 'Noise walls', 'ST')
wbs('CO', 'CO', 'Testing, commissioning and completion', 'ROOT')

# milestones
ms('MS-0010', 'Contract award and site possession', 'MS')
ms('MS-0020', 'Access to Sections A-D', 'MS'); ms('MS-0030', 'Access to Sections E-H', 'MS')
ms('MS-0040', 'Bridge 1 complete', 'MS', True); ms('MS-0050', 'Bridge 2 complete', 'MS', True)
ms('MS-0060', 'Traffic switch to new carriageway', 'MS', True); ms('MS-0070', 'Open to traffic', 'MS', True)
ms('MS-0080', 'Practical completion', 'MS', True)

# pre-construction
DES = [('ERW','Earthworks and drainage'),('PAV','Pavements'),('B1','Bridge 1'),('B2','Bridge 2'),('LGT','Lighting and ITS'),('LSC','Landscaping'),('TMG','Traffic staging'),('UPS','Underpass and walls')]
for i, (k, n) in enumerate(DES):
    a, b = f'PRE-DES-{(i+1)*20-10:03d}', f'PRE-DES-{(i+1)*20:03d}'
    act(a, f'{n} design - issued for construction', 'PRE.DES', '5', 20 + (i % 3) * 5)
    act(b, f'{n} design - review and acceptance', 'PRE.DES', '5', 10)
    lk('MS-0010', a); lk(a, b)
APP = [('010','Environmental management plan approval',15),('020','Cultural heritage management plan',25),('030','Native vegetation removal permit',30),
       ('040','Road occupancy and traffic management permits',15),('050','Rail access agreement (possessions)',45),('060','Water authority works approval',20)]
for k, n, d in APP: act(f'PRE-APP-{k}', n, 'PRE.APP', '5', d); lk('MS-0010', f'PRE-APP-{k}')
PRO = [('010','Precast box culverts - order and manufacture',40,'PRE-DES-020'),('020','Bridge 1 girders - order and manufacture',60,'PRE-DES-060'),
       ('030','Bridge 2 girders - order and manufacture',70,'PRE-DES-080'),('040','Bearings and expansion joints - supply',35,'PRE-DES-060'),
       ('050','Safety barrier - supply',30,'PRE-DES-040'),('060','Lighting poles and luminaires - supply',45,'PRE-DES-100'),
       ('070','Asphalt supply agreement',15,'PRE-DES-040'),('080','Quarry products supply agreement',15,'PRE-DES-040'),
       ('090','Signage - manufacture',30,'PRE-DES-040'),('100','Piling rig mobilisation',10,'PRE-DES-060')]
for k, n, d, p in PRO: act(f'PRE-PRO-{k}', n, 'PRE.PRO', '5', d); lk(p, f'PRE-PRO-{k}')

# site establishment
SE = [('010','Site compound establishment',10),('020','Survey control and set-out',8),('030','Environmental controls and fencing',10),
      ('040','Haul roads and site access',8),('050','Batch plant and laydown areas',12),('060','Dilapidation surveys',6),('070','Site amenities and offices',5),('080','Temporary drainage',6)]
for i, (k, n, d) in enumerate(SE):
    act(f'SE-{k}', n, 'SE', '5', d); lk('MS-0010' if i < 2 else 'SE-010', f'SE-{k}', 'FS' if i < 2 else 'SS', 0 if i < 2 else 3)
lk('PRE-APP-010', 'SE-030')
lk('SE-020', 'MS-0020'); lk('SE-030', 'MS-0020'); lk('SE-040', 'MS-0020')
lk('MS-0020', 'MS-0030', 'SS', 40)

# traffic management
TMA = [('010','Stage 1 traffic switch - set up',8),('020','Stage 1 traffic operation (side tracks)',5),('030','Stage 2 traffic switch - set up',8),
       ('040','Stage 2 traffic operation',5),('050','Stage 3 temporary line marking',4),('060','Final traffic switch - set up',6),
       ('070','Removal of temporary traffic devices',6),('080','Temporary signals - commissioning',4),('090','Variable message signs - install',3),('100','Traffic staging audit',2)]
for k, n, d in TMA: act(f'TM-{k}', n, 'TM', '5', d)
lk('PRE-APP-040', 'TM-010'); lk('PRE-DES-140', 'TM-010'); lk('TM-010', 'TM-020'); lk('TM-020', 'TM-080', 'SS'); lk('TM-080', 'TM-090')
lk('TM-030', 'TM-040'); lk('TM-040', 'TM-050'); lk('TM-060', 'MS-0060'); lk('MS-0060', 'TM-070'); lk('TM-070', 'TM-100')

# services relocation
for u, uname, dd in [('POW','power',18),('WAT','water main',15),('TEL','telecommunications',12),('GAS','gas main',14)]:
    a = f'SV-{u}-010'; act(a, f'Relocation design and authority approval - {uname}', f'SV.{u}', '5', 20); lk('MS-0010', a)
    act(f'SV-{u}-020', f'Relocate {uname} - Sections A-D', f'SV.{u}', '5', dd); lk(a, f'SV-{u}-020'); lk('MS-0020', f'SV-{u}-020')
    act(f'SV-{u}-030', f'Relocate {uname} - Sections E-H', f'SV.{u}', '5', dd); lk(f'SV-{u}-020', f'SV-{u}-030'); lk('MS-0030', f'SV-{u}-030')
    act(f'SV-{u}-040', f'Commission and handover - {uname}', f'SV.{u}', '5', 5); lk(f'SV-{u}-030', f'SV-{u}-040')

# sections
def sid(s, k, n): return f'S{s}-{k}-{n:03d}'
for i, s in enumerate(SECS):
    w = f'RD.S{s}'; first = i < 4
    E = [(10,'Clear and grub',6),(20,'Topsoil strip and stockpile',7),(30,'Bulk excavation - cut to fill',18),(40,'Embankment - lower lifts',15),
         (50,'Embankment - upper lifts',12),(60,'Subgrade trim and lime stabilisation',8),(70,'Subgrade proof roll and testing',3)]
    for n, nm, d in E: act(sid(s,'EW',n), f'{nm} - Section {s}', w+'.EW', '6', d + (3 if s in 'CF' else 0))
    lk(sid(s,'EW',10), sid(s,'EW',20), 'SS', 3); lk(sid(s,'EW',20), sid(s,'EW',30), 'SS', 4); lk(sid(s,'EW',30), sid(s,'EW',40), 'SS', 8)
    lk(sid(s,'EW',40), sid(s,'EW',50)); lk(sid(s,'EW',50), sid(s,'EW',60)); lk(sid(s,'EW',60), sid(s,'EW',70))
    lk('MS-0020' if first else 'MS-0030', sid(s,'EW',10)); lk('PRE-APP-030', sid(s,'EW',10))
    lk('SV-POW-020' if first else 'SV-POW-030', sid(s,'EW',30)); lk('SV-WAT-020' if first else 'SV-WAT-030', sid(s,'EW',30))
    if i: lk(sid(SECS[i-1],'EW',10), sid(s,'EW',10), 'FS')   # clearing crew moves through the sections
    if i: lk(sid(SECS[i-1],'EW',30), sid(s,'EW',30), 'SS', 10)  # excavation fleet
    # drainage: 3 culverts x 4, pits and pipes x 3, subsoil
    for c in range(3):
        b = 10 + c * 40
        for j, (nm, d) in enumerate([('excavation and bedding',4),('precast installation',3),('headwalls and wingwalls',5),('backfill',3)]):
            act(sid(s,'DR',b + j*10), f'Culvert {s}{c+1} {nm}', w+'.DR', '5', d)
            if j: lk(sid(s,'DR',b + (j-1)*10), sid(s,'DR',b + j*10))
        lk(sid(s,'EW',20), sid(s,'DR',b)); lk('PRE-PRO-010', sid(s,'DR',b + 10)); lk(sid(s,'DR',b + 30), sid(s,'EW',40))
    act(sid(s,'DR',130), f'Stormwater pipes - trench and lay - Section {s}', w+'.DR', '5', 10)
    act(sid(s,'DR',140), f'Stormwater pits and connections - Section {s}', w+'.DR', '5', 8)
    act(sid(s,'DR',150), f'Drainage CCTV inspection and testing - Section {s}', w+'.DR', '5', 2)
    act(sid(s,'DR',160), f'Subsoil drainage - Section {s}', w+'.DR', '5', 6)
    lk(sid(s,'EW',60), sid(s,'DR',130), 'SS', 2); lk(sid(s,'DR',130), sid(s,'DR',140), 'SS', 4); lk(sid(s,'DR',140), sid(s,'DR',150)); lk(sid(s,'EW',70), sid(s,'DR',160))
    # pavements
    P = [(10,'Subbase placement',8),(20,'Base course placement',8),(30,'Prime and primer seal',2),(40,'Kerb and channel',8),(50,'Asphalt base course',4),(60,'Asphalt wearing course',3)]
    for n, nm, d in P: act(sid(s,'PV',n), f'{nm} - Section {s}', w+'.PV', '5', d)
    lk(sid(s,'DR',160), sid(s,'PV',10)); lk(sid(s,'DR',150), sid(s,'PV',10)); lk(sid(s,'PV',10), sid(s,'PV',20)); lk(sid(s,'PV',20), sid(s,'PV',30))
    lk(sid(s,'PV',20), sid(s,'PV',40), 'SS', 3); lk(sid(s,'PV',30), sid(s,'PV',50)); lk(sid(s,'PV',40), sid(s,'PV',50), 'FF', 2); lk(sid(s,'PV',50), sid(s,'PV',60))
    lk('PRE-PRO-080', sid(s,'PV',10)); lk('PRE-PRO-070', sid(s,'PV',50))
    if i: lk(sid(SECS[i-1],'PV',10), sid(s,'PV',10), 'SS', 5); lk(sid(SECS[i-1],'PV',60), sid(s,'PV',60))
    # furniture and lighting
    F = [(10,'Lighting footings and conduits',6),(20,'Safety barrier installation',5),(30,'Signage installation',3),(40,'Line marking and RRPMs',2),(50,'Lighting poles and luminaires',4)]
    for n, nm, d in F: act(sid(s,'FN',n), f'{nm} - Section {s}', w+'.FN', '5', d)
    lk(sid(s,'PV',20), sid(s,'FN',10), 'SS', 2); lk(sid(s,'PV',60), sid(s,'FN',20)); lk(sid(s,'FN',20), sid(s,'FN',30)); lk(sid(s,'PV',60), sid(s,'FN',40))
    lk(sid(s,'FN',10), sid(s,'FN',50)); lk('PRE-PRO-060', sid(s,'FN',50)); lk('PRE-PRO-050', sid(s,'FN',20)); lk('PRE-PRO-090', sid(s,'FN',30))
    # ITS, pavement testing and sign footings
    act(sid(s,'FN',5), f'ITS conduits and pits - Section {s}', w+'.FN', '5', 5); lk(sid(s,'EW',60), sid(s,'FN',5), 'SS', 3); lk(sid(s,'FN',5), sid(s,'PV',10))
    act(sid(s,'PV',70), f'Pavement deflection and roughness testing - Section {s}', w+'.PV', '5', 2); lk(sid(s,'PV',60), sid(s,'PV',70)); lk(sid(s,'PV',70), f'S{s}-HO-005')
    act(sid(s,'FN',25), f'Sign footings - Section {s}', w+'.FN', '5', 3); lk(sid(s,'PV',40), sid(s,'FN',25)); lk(sid(s,'FN',25), sid(s,'FN',30))
    # landscaping
    act(sid(s,'LS',10), f'Topsoil respread and hydromulch - Section {s}', w+'.LS', '5', 5)
    act(sid(s,'LS',20), f'Planting - Section {s}', w+'.LS', '5', 6)
    lk(sid(s,'FN',40), sid(s,'LS',10)); lk(sid(s,'LS',10), sid(s,'LS',20)); lk('PRE-DES-120', sid(s,'LS',20))
    ms(f'S{s}-HO-010', f'Section {s} handover', w, True)
    lk(sid(s,'LS',20), f'S{s}-HO-010'); lk(sid(s,'FN',50), f'S{s}-HO-010'); lk(sid(s,'FN',30), f'S{s}-HO-010')
    act(f'S{s}-HO-005', f'Survey conformance and as-constructed - Section {s}', w, '5', 3); lk(sid(s,'FN',40), f'S{s}-HO-005'); lk(f'S{s}-HO-005', f'S{s}-HO-010')
    lk(f'S{s}-HO-010', 'TM-060')
lk('SB-EW-070', 'TM-030'); lk('SD-PV-060', 'TM-030')

# structures: two bridges
for b, sec, prev in [('B1','C','SC-EW-020'),('B2','F','SF-EW-020')]:
    w = f'ST.{b}'
    def bid(k, n): return f'{b}-{k}-{n:03d}'
    FD = [(10,'Piling - abutment A',8),(20,'Piling - abutment B',8),(30,'Piling - pier 1',6),(40,'Piling - pier 2',6),
          (50,'Pile cap - abutment A',5),(60,'Pile cap - abutment B',5),(70,'Pile cap - pier 1',4),(80,'Pile cap - pier 2',4)]
    for n, nm, d in FD: act(bid('FDN',n), nm, w+'.FDN', '5', d)
    lk('PRE-PRO-100', bid('FDN',10)); lk('PRE-PRO-100', bid('FDN',20)); lk(prev, bid('FDN',10)); lk(prev, bid('FDN',20))
    lk(bid('FDN',10), bid('FDN',30)); lk(bid('FDN',20), bid('FDN',40))
    lk(bid('FDN',10), bid('FDN',50)); lk(bid('FDN',20), bid('FDN',60)); lk(bid('FDN',30), bid('FDN',70)); lk(bid('FDN',40), bid('FDN',80))
    SB = [(10,'Abutment A wall and ballast wall',12),(20,'Abutment B wall and ballast wall',12),(30,'Pier 1 columns',8),(40,'Pier 2 columns',8),
          (50,'Pier 1 headstock',6),(60,'Pier 2 headstock',6),(70,'Bearing installation',3)]
    for n, nm, d in SB: act(bid('SUB',n), nm, w+'.SUB', '5', d)
    lk(bid('FDN',50), bid('SUB',10)); lk(bid('FDN',60), bid('SUB',20)); lk(bid('FDN',70), bid('SUB',30)); lk(bid('FDN',80), bid('SUB',40))
    lk(bid('SUB',30), bid('SUB',50)); lk(bid('SUB',40), bid('SUB',60))
    for p in [10,20,50,60]: lk(bid('SUB',p), bid('SUB',70))
    lk('PRE-PRO-040', bid('SUB',70))
    SP = [(10,'Girder delivery',5),(20,'Girder erection',4),(30,'Deck formwork and reinforcement',12),(40,'Deck pour',2),(50,'Deck curing',7),
          (60,'Parapets and traffic barriers',8),(70,'Deck waterproofing',3),(80,'Approach slab - abutment A',4),(90,'Approach slab - abutment B',4),(100,'Load test and certification',2)]
    for n, nm, d in SP: act(bid('SUP',n), nm, w+'.SUP', '7' if n == 50 else '5', d)
    lk('PRE-PRO-020' if b == 'B1' else 'PRE-PRO-030', bid('SUP',10)); lk(bid('SUB',70), bid('SUP',20)); lk(bid('SUP',10), bid('SUP',20))
    for x, y in [(20,30),(30,40),(40,50),(50,60),(60,70),(70,100),(80,100),(90,100)]: lk(bid('SUP',x), bid('SUP',y))
    lk(bid('SUP',50), bid('SUP',80)); lk(bid('SUP',50), bid('SUP',90))
    if b == 'B2': lk('PRE-APP-050', bid('SUP',20))
    lk(bid('SUP',100), 'MS-0040' if b == 'B1' else 'MS-0050')
    lk('MS-0040' if b == 'B1' else 'MS-0050', sid(sec,'PV',50))

# underpass, retaining walls, noise walls
UP = [(10,'Underpass excavation and shoring',8),(20,'Base slab',4),(30,'Precast unit installation',4),(40,'Waterproofing and backfill',5),(50,'Lighting and finishes',5),(60,'Approach paths and ramps',6)]
for n, nm, d in UP: act(f'UP-{n:03d}', f'Underpass - {nm.lower()}', 'ST.UP', '5', d)
for x, y in [(10,20),(20,30),(30,40),(40,50),(40,60)]: lk(f'UP-{x:03d}', f'UP-{y:03d}')
lk('SD-EW-020', 'UP-010'); lk('PRE-DES-160', 'UP-010'); lk('UP-040', 'SD-EW-50')if False else lk('UP-040', 'SD-EW-050')
for wl, sec in [('RW1','B'),('RW2','E'),('RW3','G')]:
    for n, nm, d in [(10,'footing',5),(20,'precast panels',6),(30,'drainage and backfill',4)]:
        act(f'{wl}-{n:03d}', f'Retaining wall {wl[-1]} (Section {sec}) - {nm}', 'ST.RW', '5', d)
    lk(f'{wl}-010', f'{wl}-020'); lk(f'{wl}-020', f'{wl}-030'); lk(sid(sec,'EW',30), f'{wl}-010', 'SS', 5); lk(f'{wl}-030', sid(sec,'EW',50)); lk('PRE-DES-160', f'{wl}-010')
for wl, sec in [('NW1','D'),('NW2','G')]:
    for n, nm, d in [(10,'piling',5),(20,'posts',4),(30,'panels',6),(40,'finishes and landscaping interface',3)]:
        act(f'{wl}-{n:03d}', f'Noise wall {wl[-1]} (Section {sec}) - {nm}', 'ST.NW', '5', d)
    lk(f'{wl}-010', f'{wl}-020'); lk(f'{wl}-020', f'{wl}-030'); lk(f'{wl}-030', f'{wl}-040'); lk(sid(sec,'EW',70), f'{wl}-010'); lk(f'{wl}-040', sid(sec,'LS',10))

# completion
CO = [('010','Lighting and ITS commissioning',5),('020','Final pavement testing',4),('030','Road safety audit - pre-opening',3),('040','As-constructed documentation',10),
      ('050','Operation and maintenance manuals',8),('060','Defects inspection',3),('070','Defects rectification',10),('080','Final cleaning and demobilisation',6),('090','Completion certification',3)]
for k, n, d in CO: act(f'CO-{k}', n, 'CO', '5', d)
for s in SECS: lk(f'S{s}-HO-010', 'CO-010'); lk(f'S{s}-HO-010', 'CO-020')
lk('CO-010', 'CO-030'); lk('CO-020', 'CO-030'); lk('MS-0060', 'CO-030'); lk('CO-030', 'MS-0070'); lk('MS-0070', 'CO-060'); lk('CO-060', 'CO-070')
lk('MS-0070', 'CO-040', 'SS'); lk('CO-040', 'CO-050', 'SS', 3); lk('CO-070', 'CO-080'); lk('CO-080', 'CO-090'); lk('CO-050', 'CO-090'); lk('CO-090', 'MS-0080')
for x in ['TM-100', 'SV-POW-040', 'SV-WAT-040', 'SV-TEL-040', 'SV-GAS-040', 'MS-0040', 'MS-0050', 'UP-050', 'UP-060']: lk(x, 'CO-060' if x.startswith('TM') else 'CO-010')

# ---------------------------------------------------------------- scheduler
def schedule(acts, links, start, minstart=None, durs=None):
    minstart = minstart or {}; durs = durs or {}
    preds = defaultdict(list); succs = defaultdict(list)
    for p, s, t, g in links:
        if p in acts and s in acts: preds[s].append((p, t, g)); succs[p].append((s, t, g))
    order, seen, tmp = [], set(), set()
    def visit(n):
        if n in seen: return
        if n in tmp: raise SystemExit('cycle at ' + n)
        tmp.add(n)
        for p, _, _ in preds[n]: visit(p)
        tmp.discard(n); seen.add(n); order.append(n)
    for n in acts: visit(n)
    ES, EF, drv = {}, {}, {}
    def dur(n): return durs.get(n, acts[n]['dur'])
    def fin(n, s): c = CALS[acts[n]['cal']]; d = dur(n); return s if d == 0 else c.add(s, d - 1)
    for n in order:
        c = CALS[acts[n]['cal']]; cand = [o(start)]
        if n in minstart: cand.append(o(minstart[n]))
        for p, t, g in preds[n]:
            pc = CALS[acts[p]['cal']]; pm = dur(p) == 0
            if t == 'FS':
                base = EF[p] if (pm and acts[p]['typ'] == 'TT_Mile') else EF[p] + 1
                cand.append(pc.add(pc.nxt(base), g) if g else base)
            elif t == 'SS': cand.append(pc.add(ES[p], g) if g else ES[p])
            elif t == 'FF':
                req = pc.add(EF[p], g) if g else EF[p]
                cand.append(c.add(c.prv(req), -(max(dur(n), 1) - 1)) if dur(n) else req)
        s = c.nxt(max(cand)); ES[n] = s; EF[n] = fin(n, s)
        drv[n] = [p for (p, t, g), v in zip(preds[n], cand[1 + (n in minstart):]) if c.nxt(v) == s]
    end = max(EF.values()); LS, LF = {}, {}
    for n in reversed(order):
        c = CALS[acts[n]['cal']]; cand = [end]
        for s2, t, g in succs[n]:
            sc = CALS[acts[s2]['cal']]
            if t == 'FS':
                lim = LS[s2] - (0 if acts[n]['typ'] == 'TT_Mile' else 1)
                cand.append(c.add(c.prv(lim), -g) if g else lim)
            elif t == 'SS': cand.append(fin(n, c.add(c.prv(LS[s2]), -g)))
            elif t == 'FF': cand.append(c.add(c.prv(LF[s2]), -g) if g else LF[s2])
        lf = c.prv(min(cand)); LF[n] = lf; LS[n] = lf if dur(n) == 0 else c.add(lf, -(dur(n) - 1))
    TF = {n: CALS[acts[n]['cal']].count(ES[n], LS[n]) for n in acts}
    last = max(acts, key=lambda n: (EF[n], n == 'MS-0080')); LP = set(); st = [last]
    while st:
        n = st.pop()
        if n in LP: continue
        LP.add(n); st.extend(drv.get(n, []))
    TF['_LP'] = LP
    return ES, EF, LS, LF, TF

# ---------------------------------------------------------------- baseline
BASE = D(2025, 2, 3)
ES, EF, LS, LF, TF = schedule(A, L, BASE)

# ---------------------------------------------------------------- as-built / update scenario
AB = {k: dict(v) for k, v in A.items()}; LB = list(L); durs = {}; minstart = {}
# 1. native vegetation permit late (+ 6 weeks)
APP_LATE = 'PRE-APP-030'; durs[APP_LATE] = 58
# 2. wet weather: earthworks in A-E run longer
for s in 'ABCDE':
    for n in (30, 40, 50): durs[sid(s,'EW',n)] = round(A[sid(s,'EW',n)]['dur'] * 1.35)
# 3. unforeseen rock in Section C: new activity between cut and fill (as built only)
AB['SC-EW-035'] = dict(name='Rock excavation - unforeseen ground conditions - Section C', wbs='RD.SC.EW', cal='6', dur=22, typ='TT_Task')
LB = [l for l in LB if not (l[0] == 'SC-EW-030' and l[1] == 'SC-EW-040')]
LB += [('SC-EW-030','SC-EW-035','SS',10), ('SC-EW-035','SC-EW-040','FS',0)]
# 4. contaminated material in Section F (as built only)
AB['SF-EW-025'] = dict(name='Contaminated soil removal and disposal - Section F', wbs='RD.SF.EW', cal='6', dur=12, typ='TT_Task')
LB += [('SF-EW-020','SF-EW-025','FS',0), ('SF-EW-025','SF-EW-030','FS',0)]
# 5. variation: additional culvert in Section D (as built only)
for j, (nm, d) in enumerate([('excavation and bedding',4),('precast installation',3),('backfill',3)]):
    AB[f'SD-DR-1{3+0}{j}'.replace('130','125') if False else f'SD-DR-{125+j:03d}'] = dict(name=f'Culvert D4 (variation) {nm}', wbs='RD.SD.DR', cal='5', dur=d, typ='TT_Task')
LB += [('SD-EW-020','SD-DR-125','FS',0), ('SD-DR-125','SD-DR-126','FS',0), ('SD-DR-126','SD-DR-127','FS',0), ('SD-DR-127','SD-EW-040','FS',0)]
# 6. rail possession: Bridge 2 girder erection deferred
minstart['B2-SUP-020'] = None  # set after baseline known (below)
# 7. Bridge 2 deck pour carried out in two stages with new IDs (one-to-many; manual match needed)
del AB['B2-SUP-040']
AB['B2-SUP-041'] = dict(name='Deck pour - stage 1 (spans 1 and 2)', wbs='ST.B2.SUP', cal='5', dur=2, typ='TT_Task')
AB['B2-SUP-042'] = dict(name='Deck pour - stage 2 (span 3)', wbs='ST.B2.SUP', cal='5', dur=2, typ='TT_Task')
LB = [l for l in LB if 'B2-SUP-040' not in (l[0], l[1])]
LB += [('B2-SUP-030','B2-SUP-041','FS',0), ('B2-SUP-041','B2-SUP-050','FS',0), ('B2-SUP-030','B2-SUP-042','FS',4)]
#    (stage 2 deliberately has no successor in the update: an open end to demonstrate the Relationships page)
# 8. Section G subbase and base placed in one combined pass (many-to-one; manual match needed)
for k in ('SG-PV-010', 'SG-PV-020'): del AB[k]
AB['SG-PV-015'] = dict(name='Subbase and base course - combined placement - Section G', wbs='RD.SG.PV', cal='5', dur=13, typ='TT_Task')
LB = [(('SG-PV-015' if p in ('SG-PV-010','SG-PV-020') else p), ('SG-PV-015' if s in ('SG-PV-010','SG-PV-020') else s), t, g) for p, s, t, g in LB]
LB = [l for l in LB if l[0] != l[1]]
# 9. renumbered activity, same name (matched on name)
AB['SD-DR-131'] = AB.pop('SD-DR-130'); LB = [(('SD-DR-131' if p == 'SD-DR-130' else p), ('SD-DR-131' if s == 'SD-DR-130' else s), t, g) for p, s, t, g in LB]
# 10. Activity ID reused in the update for different work (wrong ID match; manual override needed)
AB['SH-LS-025'] = dict(AB['SH-LS-020'])           # planting renumbered...
AB['SH-LS-020'] = dict(name='Rock armour scour protection - Section H', wbs='RD.SH.DR', cal='5', dur=4, typ='TT_Task')  # ...and its old ID reused
LB = [(p, ('SH-LS-025' if s == 'SH-LS-020' else s), t, g) if p != 'SH-LS-020' else ('SH-LS-025', s, t, g) for p, s, t, g in LB]
LB += [('SH-DR-150', 'SH-LS-020', 'FS', 0), ('SH-LS-020', 'SH-HO-010', 'FS', 0)]
# 11. descoped: lighting poles in Section B deleted (as planned only)
del AB['SB-FN-050']; LB = [l for l in LB if 'SB-FN-050' not in (l[0], l[1])]
# general productivity variation on other activities
for k, v in AB.items():
    if k in durs or v['dur'] == 0 or k.startswith(('B1-SUB-0','B1-FDN-0')): continue
    if random.random() < 0.35: durs[k] = max(1, round(v['dur'] * random.choice([0.85, 1.1, 1.2, 1.3])))
minstart['B2-SUP-020'] = fromo(EF['B2-SUP-020'] + 95)
for k in list(minstart):
    if minstart[k] is None: del minstart[k]

bES, bEF, bLS, bLF, bTF = schedule(AB, LB, BASE, minstart, durs)
DATA_DATE = D(2025, 11, 3)
DDo = o(DATA_DATE)

# ---------------------------------------------------------------- XER writer
def iso(n, t): return '' if n is None else f"{fromo(n).isoformat()} {t}"
def xer_file(path, pid, code, acts, links, ES, EF, LS, LF, TF, dd, update=False, durs=None, base_dates=None):
    durs = durs or {}
    rows = {}
    W_ids = {w[0]: str(int(pid) * 1000 + i) for i, w in enumerate(W)}
    rows['CALENDAR'] = [dict(clndr_id=c.id, default_flag='Y' if c.id == '1' else 'N', clndr_name=c.name, proj_id='', base_clndr_id='', clndr_type='CA_Base',
                             day_hr_cnt=8, week_hr_cnt=8 * len(c.days), clndr_data=c.xer()) for c in (C5, C6, C7)]
    rows['PROJECT'] = [dict(proj_id=pid, proj_short_name=code, clndr_id='1', plan_start_date=iso(o(BASE), '07:00'), last_recalc_date=iso(o(dd), '00:00'),
                            scd_end_date=iso(max(EF.values()), '15:00'), critical_path_type='CT_DrivPath' if update else 'CT_TotFloat', critical_drtn_hr_cnt=0 if update else 8)]
    rows['SCHEDOPTIONS'] = [dict(schedoptions_id=pid, proj_id=pid, sched_calendar_on_relationship_lag='rcal_Predecessor')]
    rows['PROJWBS'] = [dict(wbs_id=W_ids[c], proj_id=pid, obs_id='1', seq_num=i * 10, proj_node_flag='Y' if p is None else 'N', status_code='WS_Open',
                            wbs_short_name=code if p is None else s, wbs_name=n, parent_wbs_id='' if p is None else W_ids[p]) for i, (c, s, n, p) in enumerate(W)]
    ids = {k: str(int(pid) * 10000 + i) for i, k in enumerate(acts)}
    T = []
    for k, a in acts.items():
        d = durs.get(k, a['dur']); cal = CALS[a['cal']]; hrs = d * 8
        r = dict(task_id=ids[k], proj_id=pid, wbs_id=W_ids[a['wbs']], clndr_id=cal.id, phys_complete_pct=0, driving_path_flag='N', task_type=a['typ'],
                 status_code='TK_NotStart', task_code=k, task_name=a['name'], total_float_hr_cnt='', target_drtn_hr_cnt=hrs, remain_drtn_hr_cnt=hrs,
                 act_start_date='', act_end_date='', restart_date='', reend_date='', target_start_date='', target_end_date='',
                 early_start_date='', early_end_date='', late_start_date='', late_end_date='')
        s, f = ES[k], EF[k]
        tg = base_dates.get(k) if base_dates else (s, f)
        if tg: r.update(target_start_date=iso(tg[0], '07:00'), target_end_date=iso(tg[1], '15:00'))
        crit = k in TF['_LP']
        if not update or s >= DDo:
            r.update(early_start_date=iso(s, '07:00'), early_end_date=iso(f, '15:00'), late_start_date=iso(LS[k], '07:00'), late_end_date=iso(LF[k], '15:00'),
                     restart_date=iso(s, '07:00'), reend_date=iso(f, '15:00'), total_float_hr_cnt=TF[k] * 8, driving_path_flag='Y' if crit else 'N')
        elif f < DDo:
            r.update(status_code='TK_Complete', phys_complete_pct=100, remain_drtn_hr_cnt=0,
                     act_start_date='' if a['typ'] == 'TT_FinMile' else iso(s, '07:00'), act_end_date='' if a['typ'] == 'TT_Mile' else iso(f, '15:00'))
        else:
            rem = cal.count(DDo, f + 1)
            r.update(status_code='TK_Active', phys_complete_pct=round(100 * (1 - rem / max(d, 1))), act_start_date=iso(s, '07:00'), remain_drtn_hr_cnt=rem * 8,
                     early_start_date=iso(cal.nxt(DDo), '07:00'), early_end_date=iso(f, '15:00'), restart_date=iso(cal.nxt(DDo), '07:00'), reend_date=iso(f, '15:00'),
                     late_start_date=iso(LS[k], '07:00'), late_end_date=iso(LF[k], '15:00'), total_float_hr_cnt=TF[k] * 8, driving_path_flag='Y' if crit else 'N')
        T.append(r)
    rows['TASK'] = T
    rows['TASKPRED'] = [dict(task_pred_id=str(int(pid) * 100000 + i), task_id=ids[s], pred_task_id=ids[p], proj_id=pid, pred_proj_id=pid, pred_type='PR_' + t,
                             lag_hr_cnt=g * 8) for i, (p, s, t, g) in enumerate(links) if p in acts and s in acts]
    out = ['ERMHDR\t20.12\t' + dd.isoformat() + '\tProject\tadmin\tPlanner\tdbxDatabaseNoName\tProject Management\tAUD']
    for name in ['CALENDAR', 'PROJECT', 'SCHEDOPTIONS', 'PROJWBS', 'TASK', 'TASKPRED']:
        R = rows[name]; f = list(R[0].keys())
        out.append('%T\t' + name); out.append('%F\t' + '\t'.join(f))
        for r in R: out.append('%R\t' + '\t'.join('' if r[k] is None else str(r[k]) for k in f))
    out.append('%E')
    with open(path, 'w', encoding='utf-8', newline='\r\n') as fh: fh.write('\n'.join(out) + '\n')
    return len(T), len(rows['TASKPRED'])

if __name__ == '__main__':
    outdir = sys.argv[1] if len(sys.argv) > 1 else '.'
    n1 = xer_file(f'{outdir}/NAR2-BL01 baseline (illustrative).xer', '1101', 'NAR2-BL01', A, L, ES, EF, LS, LF, TF, BASE)
    bd = {k: (ES[k], EF[k]) for k in A}
    n2 = xer_file(f'{outdir}/NAR2-U14 update (illustrative).xer', '2202', 'NAR2-U14', AB, LB, bES, bEF, bLS, bLF, bTF, DATA_DATE, update=True, durs=durs, base_dates=bd)
    print('baseline', n1, 'finish', fromo(max(EF.values())), '| update', n2, 'finish', fromo(max(bEF.values())), '| data date', DATA_DATE)
    print('PC planned', fromo(EF['MS-0080']), 'forecast', fromo(bEF['MS-0080']))
    crit = [k for k in A if TF[k] <= 1]; print('baseline TF<=1d', len(crit), 'baseline LP', len(TF['_LP']), 'update LP', len(bTF['_LP']))
    print('BL LP', sorted(TF['_LP'], key=lambda k: ES[k]))
    print('UP LP', sorted(bTF['_LP'], key=lambda k: bES[k]))
    print('update: complete', sum(1 for k in AB if bEF[k] < DDo), 'active', sum(1 for k in AB if bES[k] < DDo <= bEF[k]), 'not started', sum(1 for k in AB if bES[k] >= DDo))
    print('B1 abutments TF', TF['B1-SUB-010'], TF['B1-SUB-020'], 'B2 stage pours', fromo(bEF['B2-SUP-041']), fromo(bEF['B2-SUP-042']))
