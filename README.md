# Chefs Cake World
Run npm ci on a fresh checkout, then npm start. Open http://127.0.0.1:3000. Run npm test for checks.

POST /api/bill with application/json following example.json. Optional terms is an array of four English strings (85 characters each). GET /terms returns defaults. Use YYYY-MM-DD and 1–500 products. Quantity and rate accept up to two decimal places. Unit and weight are labels. Each line is rounded to paise before summation. Use printable ASCII text. Success returns a PDF attachment. Invalid input returns HTTP 400. No invoices are stored.

PowerShell example

    Invoke-RestMethod -Method Post -Uri http://127.0.0.1:3000/api/bill -ContentType application/json -InFile example.json -OutFile bill.pdf
