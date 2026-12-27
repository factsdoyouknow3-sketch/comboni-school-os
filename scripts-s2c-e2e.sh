#!/bin/bash
# E2E verification for S2-c (StudentDay + StudentTop50) — single-session runner
set -u
cd /home/z/my-project

# 1) launch dev server inside this session
( bun dev > /dev/null 2>&1 & disown ) || true
ready=""
for i in $(seq 1 40); do
  code=$(curl -s -o /dev/null -w "%{http_code}" -m 5 http://127.0.0.1:3000/ 2>/dev/null)
  if [ "$code" = "200" ]; then ready=yes; echo "SERVER READY (try $i)"; break; fi
  sleep 3
done
[ -z "$ready" ] && { echo "SERVER NEVER READY"; exit 1; }

B="agent-browser --session s2c"
$B set viewport 390 844 >/dev/null
$B open http://127.0.0.1:3000/ >/dev/null
$B wait --load networkidle >/dev/null 2>&1 || true
sleep 2

# 2) student login via the pre-filled STUDENT ACCESS door
$B find text "STUDENT ACCESS" click >/dev/null 2>&1 || echo "FAIL: student access click"
sleep 1
$B find role button click --name "Enter" >/dev/null 2>&1 || echo "FAIL: enter click"
$B wait --load networkidle >/dev/null 2>&1 || true
sleep 3
echo "URL after login: $($B get url 2>/dev/null)"
$B wait --text "Timetable" >/dev/null 2>&1 || echo "NOTE: no Timetable text yet (home?)"

# 3) timetable screen
$B find role button click --name "Timetable" >/dev/null 2>&1 || echo "FAIL: open timetable"
sleep 4
$B screenshot /home/z/my-project/shot-day.png >/dev/null 2>&1
echo "--- DAY SCREEN TEXT ---"
$B eval "document.body.innerText.slice(0, 700)" 2>/dev/null

# 4) switch to Tuesday via DayStrip
$B find role button click --name "Day Tue" >/dev/null 2>&1 || echo "FAIL: day switch"
sleep 2
$B screenshot /home/z/my-project/shot-day-tue.png >/dev/null 2>&1
echo "TUE CHECK: $($B eval "document.body.innerText.includes('Tuesday')" 2>/dev/null)"

# 5) top50 via the medal FAB
$B find role button click --name "Top 50 students" >/dev/null 2>&1 || echo "FAIL: top50 fab"
sleep 5
$B screenshot /home/z/my-project/shot-top50.png >/dev/null 2>&1
echo "--- TOP50 HEAD TEXT ---"
$B eval "document.body.innerText.slice(0, 400)" 2>/dev/null

# 6) scroll to your row + bottom key
$B scroll down 1400 >/dev/null 2>&1
sleep 1
$B screenshot /home/z/my-project/shot-top50-b.png >/dev/null 2>&1
echo "YOU PIN: $($B eval "document.body.innerText.includes('YOU')" 2>/dev/null)"
echo "POSITION FLAG: $($B eval "document.body.innerText.includes('Your position')" 2>/dev/null)"
echo "BACK KEY: $($B eval "document.body.innerText.includes('Back to my school')" 2>/dev/null)"

# 7) your-position jump (if the student ranks below the podium)
$B find text "Your position" click >/dev/null 2>&1 && sleep 2 && $B screenshot /home/z/my-project/shot-top50-me.png >/dev/null 2>&1

# 8) errors
echo "--- PAGE ERRORS ---"
$B errors 2>&1 | tail -5
echo "--- CONSOLE (filtered) ---"
$B console 2>&1 | rg -v "prisma|Download the React DevTools" | tail -12
echo "DONE"
