# 5. Test members

100 invented members: 20 scenarios with 5 members each. No real people. Any likeness to a real name or NEP is chance.

Open the CRM at http://localhost:3001, search for a NEP or a name, and select the NEP. The portal opens that member.

This page is generated together with `src/services/policy-service/Data/members.json` and `src/apps/crm-web/data/savers.json`, so the NEPs always match. To change the data, edit the generator and run it again from the repository root:
```powershell
node src/services/policy-service/tools/generate-members.mjs
```

| Scenario | NEP | Name | Accounts |
|---|---|---|---|
| Everything: several accounts, freeze, PBAs, HBP, tax receipts | 5273 9018 6 | Gagnon, Isabelle | 4 |
| Everything: several accounts, freeze, PBAs, HBP, tax receipts | 9907 2633 0 | Tremblay, Étienne | 4 |
| Everything: several accounts, freeze, PBAs, HBP, tax receipts | 9811 8197 6 | Leblanc, Charles | 4 |
| Everything: several accounts, freeze, PBAs, HBP, tax receipts | 9295 8446 1 | Simard, Amélie | 4 |
| Everything: several accounts, freeze, PBAs, HBP, tax receipts | 9737 8678 7 | Poirier, Chantal | 4 |
| One open RRSP account with one PBA | 9302 3275 6 | Simard, Camille | 1 |
| One open RRSP account with one PBA | 9171 4786 6 | Diallo, Pascale | 1 |
| One open RRSP account with one PBA | 9955 7527 2 | Lavoie, Hugo | 1 |
| One open RRSP account with one PBA | 9275 5437 9 | Lavoie, Amélie | 1 |
| One open RRSP account with one PBA | 9013 4155 1 | Pelletier, Étienne | 1 |
| PBA split between RRSP and Non-RRSP | 9740 8716 6 | Girard, Amélie | 2 |
| PBA split between RRSP and Non-RRSP | 9049 1245 0 | Cloutier, Karine | 2 |
| PBA split between RRSP and Non-RRSP | 9331 6448 7 | Bergeron, Béatrice | 2 |
| PBA split between RRSP and Non-RRSP | 9400 5705 7 | Vachon, Karine | 2 |
| PBA split between RRSP and Non-RRSP | 9700 6677 4 | Côté, Benoît | 2 |
| Active purchase freeze | 9076 2227 2 | Bélanger, Étienne | 2 |
| Active purchase freeze | 9026 0211 5 | Roy, Pascale | 2 |
| Active purchase freeze | 9028 1776 4 | Poirier, Sofia | 2 |
| Active purchase freeze | 9623 5834 2 | Roy, Maude | 2 |
| Active purchase freeze | 9747 9118 1 | Simard, Félix | 2 |
| Active redemption freeze, plus an expired one | 9709 7942 8 | Haddad, Camille | 1 |
| Active redemption freeze, plus an expired one | 9734 8672 9 | Bergeron, Olivier | 1 |
| Active redemption freeze, plus an expired one | 9612 7942 9 | Leblanc, Karine | 1 |
| Active redemption freeze, plus an expired one | 9100 7427 8 | Fortin, Félix | 1 |
| Active redemption freeze, plus an expired one | 9523 1452 0 | Vachon, Nadia | 1 |
| History only: PBA ended and freeze expired | 9354 4304 4 | Caron, Nadia | 1 |
| History only: PBA ended and freeze expired | 9120 0734 7 | Simard, Béatrice | 1 |
| History only: PBA ended and freeze expired | 9163 7635 8 | Simard, Daniel | 1 |
| History only: PBA ended and freeze expired | 9857 1522 5 | Roy, Sofia | 1 |
| History only: PBA ended and freeze expired | 9797 8646 9 | Haddad, Karine | 1 |
| PBA suspended | 9237 6659 4 | Morin, Chantal | 1 |
| PBA suspended | 9571 9460 6 | Simard, Olivier | 1 |
| PBA suspended | 9991 0798 1 | Pelletier, Nadia | 1 |
| PBA suspended | 9309 3868 7 | Girard, Étienne | 1 |
| PBA suspended | 9234 1465 1 | Pelletier, Béatrice | 1 |
| Five PBAs on one account | 9283 8757 2 | Lavoie, Sofia | 1 |
| Five PBAs on one account | 9913 7532 0 | Vachon, Geneviève | 1 |
| Five PBAs on one account | 9509 8798 3 | Morin, Louis | 1 |
| Five PBAs on one account | 9402 8721 9 | Tremblay, Hugo | 1 |
| Five PBAs on one account | 9654 0211 1 | Ouellet, Inès | 1 |
| HBP (RAP) open, repayments up to date | 9367 7848 1 | Côté, Amélie | 1 |
| HBP (RAP) open, repayments up to date | 9445 6313 8 | Fortin, Étienne | 1 |
| HBP (RAP) open, repayments up to date | 9075 0961 8 | Tremblay, Inès | 1 |
| HBP (RAP) open, repayments up to date | 9866 8684 0 | Cloutier, Charles | 1 |
| HBP (RAP) open, repayments up to date | 9261 8661 0 | Côté, Étienne | 1 |
| HBP (RAP) open, missed repayments with penalty | 9150 7232 7 | Côté, Minh | 1 |
| HBP (RAP) open, missed repayments with penalty | 9434 0940 4 | Ouellet, Élise | 1 |
| HBP (RAP) open, missed repayments with penalty | 9200 3195 4 | Lapointe, Antoine | 1 |
| HBP (RAP) open, missed repayments with penalty | 9940 3651 4 | Haddad, Étienne | 1 |
| HBP (RAP) open, missed repayments with penalty | 9105 7325 3 | Caron, Karine | 1 |
| LLP (REEP) open | 9843 1753 5 | Pelletier, Charles | 1 |
| LLP (REEP) open | 9485 9195 3 | Cloutier, Camille | 1 |
| LLP (REEP) open | 9767 6777 3 | Gauthier, Louis | 1 |
| LLP (REEP) open | 9481 2201 3 | Bouchard, Raphaël | 1 |
| LLP (REEP) open | 9639 7589 7 | Diallo, Félix | 1 |
| HBP (RAP) fully repaid and LLP (REEP) open | 9561 4292 0 | Fortin, Karine | 1 |
| HBP (RAP) fully repaid and LLP (REEP) open | 9640 8758 2 | Leblanc, Antoine | 1 |
| HBP (RAP) fully repaid and LLP (REEP) open | 9806 9248 5 | Haddad, Benoît | 1 |
| HBP (RAP) fully repaid and LLP (REEP) open | 9095 9823 2 | Haddad, Pascale | 1 |
| HBP (RAP) fully repaid and LLP (REEP) open | 9805 9889 7 | Diallo, Fatima | 1 |
| Payroll savings (RSS) | 9804 9688 3 | Bélanger, Benoît | 1 |
| Payroll savings (RSS) | 9203 4258 7 | Gauthier, Sofia | 1 |
| Payroll savings (RSS) | 9754 2590 3 | Bergeron, Minh | 1 |
| Payroll savings (RSS) | 9802 9833 4 | Lavoie, Fatima | 1 |
| Payroll savings (RSS) | 9546 3094 2 | Morin, Félix | 1 |
| Redemption in progress, eligible shares calculated | 9328 7076 7 | Bergeron, Inès | 1 |
| Redemption in progress, eligible shares calculated | 9334 0435 6 | Bergeron, Étienne | 1 |
| Redemption in progress, eligible shares calculated | 9982 7320 3 | Pelletier, Chantal | 1 |
| Redemption in progress, eligible shares calculated | 9864 7888 5 | Bergeron, Sofia | 1 |
| Redemption in progress, eligible shares calculated | 9505 3770 3 | Nguyen, Karine | 1 |
| VIP (confidential) member | 9277 2363 6 | Ouellet, Daniel | 2 |
| VIP (confidential) member | 9344 1834 5 | Nguyen, Antoine | 2 |
| VIP (confidential) member | 9078 0649 5 | Côté, Jérôme | 2 |
| VIP (confidential) member | 9982 7097 8 | Ouellet, Louis | 2 |
| VIP (confidential) member | 9154 5647 7 | Ouellet, Jérôme | 2 |
| New member: pending account, no activity yet | 9678 1057 8 | Lapointe, Nadia | 1 |
| New member: pending account, no activity yet | 9620 9862 0 | Tremblay, Raphaël | 1 |
| New member: pending account, no activity yet | 9143 9606 6 | Lapointe, Karine | 1 |
| New member: pending account, no activity yet | 9181 2674 1 | Bouchard, Louis | 1 |
| New member: pending account, no activity yet | 9199 5299 6 | Caron, Camille | 1 |
| Closed account after full redemption | 9342 0813 8 | Cloutier, Étienne | 1 |
| Closed account after full redemption | 9109 9300 8 | Cloutier, Minh | 1 |
| Closed account after full redemption | 9582 4816 4 | Morin, Jérôme | 1 |
| Closed account after full redemption | 9023 2166 0 | Bouchard, Chantal | 1 |
| Closed account after full redemption | 9847 4340 2 | Bouchard, Daniel | 1 |
| Six accounts and more than 30 transactions | 9217 3735 0 | Tremblay, Louis | 6 |
| Six accounts and more than 30 transactions | 9451 9925 9 | Cloutier, Félix | 6 |
| Six accounts and more than 30 transactions | 9246 3356 7 | Tremblay, Geneviève | 6 |
| Six accounts and more than 30 transactions | 9144 0733 3 | Gauthier, Charles | 6 |
| Six accounts and more than 30 transactions | 9571 3728 1 | Haddad, Geneviève | 6 |
| Tax receipts: cancelled, replaced, duplicate, penalty, not issued | 9954 4353 9 | Tremblay, Élise | 1 |
| Tax receipts: cancelled, replaced, duplicate, penalty, not issued | 9240 4139 9 | Morin, Antoine | 1 |
| Tax receipts: cancelled, replaced, duplicate, penalty, not issued | 9334 5843 1 | Lavoie, Inès | 1 |
| Tax receipts: cancelled, replaced, duplicate, penalty, not issued | 9457 9359 5 | Diallo, Jérôme | 1 |
| Tax receipts: cancelled, replaced, duplicate, penalty, not issued | 9298 8306 1 | Caron, Raphaël | 1 |
| Member without any account | 9190 7116 7 | Lavoie, Maude | 0 |
| Member without any account | 9966 6033 6 | Bouchard, Étienne | 0 |
| Member without any account | 9346 1733 2 | Bouchard, Maude | 0 |
| Member without any account | 9419 9795 6 | Leblanc, Inès | 0 |
| Member without any account | 9793 8709 5 | Nguyen, Amélie | 0 |
