#!/bin/bash
set -eu
cd "$(dirname "$0")"
export HS_NATIVE=1 HS_SCENE="$1"
case "$1" in
cad) port=8776;;
apt) port=8777;;
studio) port=8775;;
*) exit 2;;
esac
url="http://127.0.0.1:$port"
ready(){
 curl --max-time 3 --noproxy '*' -fsS "$url/health" 2>/dev/null | grep -q "habitat-sketch-v4.*$1.*true"
}
if ready "$1"; then open "$url"; exit; fi
echo "Habitat Sketch  ·  $url"
echo '保留此窗口运行。按 Control+C 结束服务。'
(
 for i in {1..120}; do
   sleep 1
   if ready "$1"; then open "$url"; exit; fi
 done
) &
watcher=$!
trap 'kill "$watcher" 2>/dev/null || true' EXIT
./run-native desk.py
