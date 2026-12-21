# Chefs Cake World
Run npm ci on a fresh checkout, then npm start. Open http://127.0.0.1:6060. Run npm test for checks.

POST /api/bill with application/json following example.json. Optional terms is an array of four English strings (85 characters each). GET /terms returns defaults. Use YYYY-MM-DD and 1–500 products. Quantity and rate accept up to two decimal places. Unit and weight are labels. Each line is rounded to paise before summation. Use printable ASCII text. Success returns a PDF attachment. Invalid input returns HTTP 400. No invoices are stored.

## Password login
The first startup generates a password in .billing-password beside server.js unless BILL_PASSWORD is set. Keep this file private. For hosting, set BILL_PASSWORD in the service environment so it survives redeploys. Use HTTPS and set COOKIE_SECURE=true for HTTPS deployments. Sessions expire after eight hours or on restart. Sign out revokes the current session.

PowerShell example

    $password = Read-Host 'Billing password' -MaskInput
    Invoke-WebRequest -Uri http://127.0.0.1:6060/login -Method Post -Body @{password=$password} -SessionVariable billing
    Invoke-RestMethod -Method Post -Uri http://127.0.0.1:6060/api/bill -WebSession $billing -ContentType application/json -InFile example.json -OutFile bill.pdf
