"""Usa el APK en el emulador como lo haría una persona y comprueba que los avisos suenen."""
import base64, io, re, subprocess, sys, time
import xml.etree.ElementTree as ET
P = 'com.deysonlh.cumbre'
def adb(*a, raw=False):
    r = subprocess.run(['adb', *a], capture_output=True, timeout=90); return r.stdout if raw else r.stdout.decode(errors='replace') + r.stderr.decode(errors='replace')
shots = []
def shot(): shots.append(adb('exec-out', 'screencap', '-p', raw=True))
def nodes():
    adb('shell', 'uiautomator', 'dump', '/sdcard/u.xml'); x = adb('exec-out', 'cat', '/sdcard/u.xml')
    try: return list(ET.fromstring(x[x.index('<?xml'):]).iter('node'))
    except Exception: return []
def find(t, exact=False):
    for n in nodes():
        for v in (n.get('text', ''), n.get('content-desc', '')):
            if v == t or (not exact and t.lower() in v.lower()): return [int(i) for i in re.findall(r'\d+', n.get('bounds'))]
def tap(t, tries=12, exact=False):
    for _ in range(tries):
        b = find(t, exact)
        if b: adb('shell', 'input', 'tap', str((b[0] + b[2]) // 2), str((b[1] + b[3]) // 2)); time.sleep(2); return
        time.sleep(1.5)
    shot(); fail(f'No encontré «{t}»')
def dump():
    from PIL import Image
    ims = [Image.open(io.BytesIO(s)).convert('RGB') for s in shots if s]
    ims = [i.resize((300, i.height * 300 // i.width)) for i in ims]
    if ims:
        o = Image.new('RGB', (310 * len(ims), max(i.height for i in ims)), 'white')
        for k, i in enumerate(ims): o.paste(i, (310 * k, 0))
        b = io.BytesIO(); o.save(b, 'JPEG', quality=72); d = base64.b64encode(b.getvalue()).decode()
        for i in range(0, len(d), 4000): print('IMG:' + d[i:i + 4000])
def fail(m):
    dump(); print('\n'.join(l for l in adb('logcat', '-d').splitlines() if re.search(r'Capacitor|chromium|AndroidRuntime|cumbre', l))[-6000:]); print('FALLO:', m); sys.exit(1)

print(adb('install', 'Cumbre.apk')); adb('logcat', '-c')
print(adb('shell', 'am', 'start', '-W', '-n', f'{P}/.MainActivity')); time.sleep(8); shot()
tap('Probar sin cuenta'); shot(); tap('Continuar'); tap('Activar avisos'); shot(); tap('Allow', exact=True); time.sleep(2); shot()
tap('Sesión libre'); tap('Iniciar', exact=True); time.sleep(3); shot()
alarms = adb('shell', 'dumpsys', 'alarm'); mine = [l.strip() for l in alarms.splitlines() if P in l and 'RTC' in l]
print('ALARMAS:', *mine[:6], sep='\n')
if not mine: fail('No quedó ninguna alarma programada')
exact = re.search(re.escape(P) + r'[\s\S]{0,900}?window=0', alarms) is not None; print('EXACTA:', exact)
# Cierra la app como hace Android, adelanta el reloj y comprueba que el aviso llegue con la pantalla apagada.
adb('shell', 'input', 'keyevent', 'KEYCODE_HOME'); time.sleep(2); adb('shell', 'am', 'kill', P); adb('shell', 'input', 'keyevent', 'KEYCODE_SLEEP'); time.sleep(1)
adb('root'); time.sleep(4); now = int(adb('shell', 'date', '+%s')); adb('shell', 'settings', 'put', 'global', 'auto_time', '0'); adb('shell', 'date', f'@{now + 24 * 60 + 50}'); time.sleep(60)
n = adb('shell', 'dumpsys', 'notification', '--noredact'); ok = P in n and 'Terminó' in n; print('AVISO RECIBIDO:', ok)
adb('shell', 'input', 'keyevent', 'KEYCODE_WAKEUP'); time.sleep(2); shot(); adb('shell', 'wm', 'dismiss-keyguard'); time.sleep(1)
adb('shell', 'am', 'start', '-W', '-n', f'{P}/.MainActivity'); time.sleep(8); shot()
log = adb('logcat', '-d')
bad = [l for l in log.splitlines() if (P in l and ('FATAL' in l or 'has died' in l and 'crash' in l)) or ('localhost' in l and re.search('Uncaught|Refused to|violates', l))]
if re.search(r'FATAL EXCEPTION[^\n]*\n[^\n]*Process: ' + re.escape(P), log): bad.append('cierre inesperado')
if bad: print(*bad[:10], sep='\n'); fail('La app tuvo un error')
if not any(find('0:00') or find('Terminó') or time.sleep(2) for _ in range(6)): fail('Al volver, el contador no reconoció que terminó')
if not ok: fail('El aviso no llegó')
dump(); print('TODO BIEN')
