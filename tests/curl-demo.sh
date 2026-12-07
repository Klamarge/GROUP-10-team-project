#!/usr/bin/env bash
# Walk through the full flow with curl (the server must already be running at BASE): bash tests/curl-demo.sh
BASE=${BASE:-http://localhost:8099}; H='Content-Type: application/json'; J=/tmp/yl_user.txt; C=/tmp/yl_courier.txt; A=/tmp/yl_admin.txt
id() { node -pe "JSON.parse(require('fs').readFileSync(0)).order.id"; }
login() { curl -s -c "$2" -H "$H" -d "{\"username\":\"$1\",\"password\":\"demo123\"}" $BASE/api/login >/dev/null; }
login linxiao $J; login chenmo $C; login admin $A

echo "1) estimate fee";  curl -s -b $J -H "$H" -d '{"weight":2,"origin_zone":"Kowloon","dest_zone":"Lantau","service":"express"}' $BASE/api/orders/estimate; echo
echo "2) create order"
ORDER_ID=$(curl -s -b $J -H "$H" -d '{"sender_name":"Lin Xiao","sender_phone":"90001234","origin_zone":"Kowloon","origin_addr":"1 Nathan Rd","receiver_name":"Bob","receiver_phone":"91110000","dest_zone":"Lantau","dest_addr":"2 Tung Chung Rd","item_desc":"Book","weight":2,"service":"express"}' $BASE/api/orders | id); echo "order id = $ORDER_ID"
echo "3) wrong payment password (expect 402)"; curl -s -o /dev/null -w "%{http_code}\n" -b $J -H "$H" -d '{"password":"wrong"}' $BASE/api/orders/$ORDER_ID/pay
echo "4) pay (auto dispatch -> assigned)";  curl -s -b $J -H "$H" -d '{"password":"demo123"}' $BASE/api/orders/$ORDER_ID/pay | node -pe "const j=JSON.parse(require('fs').readFileSync(0)); j.order.status+' / courier '+j.order.courier_name"
echo "5) courier tasks";  curl -s -b $C $BASE/api/courier/tasks | node -pe "JSON.parse(require('fs').readFileSync(0)).tasks.length+' task(s)'"
for act in accept pickup out-for-delivery deliver; do echo "6) courier $act"; curl -s -b $C -X POST $BASE/api/courier/tasks/$ORDER_ID/$act | node -pe "JSON.parse(require('fs').readFileSync(0)).order.status"; done
echo "7) customer tracks parcel"; curl -s -b $J $BASE/api/orders/$ORDER_ID | node -pe "const j=JSON.parse(require('fs').readFileSync(0)); j.events.map(e=>e.status).join(' > ')"
echo "8) admin dashboard"; curl -s -b $A $BASE/api/admin | node -pe "const s=JSON.parse(require('fs').readFileSync(0)).stats; 'total='+s.total+' delivered='+s.delivered+' revenue='+s.revenue"
echo "9) admin: create courier"; curl -s -b $A -H "$H" -d '{"username":"courier9","password":"secret1","role":"courier","zone":"Lantau"}' $BASE/api/admin/users | head -c 120; echo
echo "10) admin: delete order $ORDER_ID"; curl -s -b $A -X DELETE $BASE/api/admin/orders/$ORDER_ID; echo
