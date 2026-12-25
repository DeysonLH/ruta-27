#!/usr/bin/env bash
# Instala el APK en el emulador, lo abre y comprueba que no se cierre.
set -euo pipefail
mkdir -p capturas; P=com.deysonlh.cumbre
adb install Cumbre.apk; adb logcat -c
adb shell am start -W -n $P/.MainActivity; sleep 15
adb exec-out screencap -p > capturas/1-inicio.png
adb logcat -d > capturas/log.txt
adb shell pidof $P
if grep -E "FATAL EXCEPTION|Uncaught|Refused to" capturas/log.txt; then echo "La app falló al abrir"; exit 1; fi
